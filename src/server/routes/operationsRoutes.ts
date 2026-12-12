import { Router } from 'express';
import {
  calculateGradeFromScale,
  createNotification,
  getDb,
  logActivity,
  saveDb,
} from '../db/store.ts';
import { type AuthenticatedRequest, requireAuth, requireRole } from '../middleware/auth.ts';

const router = Router();

// --- ATTENDANCE ---
router.get('/attendance', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  let records = db.attendance;

  if (req.authUser!.role === 'student') {
    const stu = db.students.find((s) => s.userId === req.authUser!.id);
    records = stu ? records.filter((a) => a.studentId === stu.id) : [];
  } else if (req.authUser!.role === 'faculty') {
    const fac = db.faculty.find((f) => f.userId === req.authUser!.id);
    const assigned = new Set(fac?.assignedCourseIds || []);
    records = records.filter((a) => assigned.has(a.courseId));
  }

  if (req.query.courseId) {
    records = records.filter((a) => a.courseId === req.query.courseId);
  }
  if (req.query.date) {
    records = records.filter((a) => a.date === req.query.date);
  }
  if (req.query.studentId && req.authUser!.role !== 'student') {
    records = records.filter((a) => a.studentId === req.query.studentId);
  }

  // Compute transparent per-course summaries
  const summaryMap = new Map<string, { courseId: string; total: number; present: number; absent: number; late: number }>();
  for (const r of records) {
    const entry = summaryMap.get(r.courseId) || { courseId: r.courseId, total: 0, present: 0, absent: 0, late: 0 };
    entry.total += 1;
    if (r.status === 'present') entry.present += 1;
    else if (r.status === 'late') entry.late += 1;
    else entry.absent += 1;
    summaryMap.set(r.courseId, entry);
  }

  const courseSummaries = Array.from(summaryMap.values()).map((s) => {
    const crs = db.courses.find((c) => c.id === s.courseId);
    const pct = s.total > 0 ? Math.round(((s.present + s.late) / s.total) * 100) : 100;
    return {
      ...s,
      courseCode: crs?.code || s.courseId,
      courseTitle: crs?.title || '',
      percentage: pct,
    };
  });

  res.json({ attendance: records, courseSummaries });
});

router.post('/attendance/mark', requireAuth, requireRole('super_admin', 'university_admin', 'faculty'), (req: AuthenticatedRequest, res) => {
  const { courseId, date, entries } = req.body || {};
  if (!courseId || !date || !Array.isArray(entries)) {
    res.status(400).json({ error: 'Course, date, and attendance entries are required.' });
    return;
  }
  const db = getDb();
  const course = db.courses.find((c) => c.id === courseId);
  if (!course) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }
  if (req.authUser!.role === 'faculty') {
    const fac = db.faculty.find((f) => f.userId === req.authUser!.id);
    if (!fac || (!fac.assignedCourseIds.includes(course.id) && course.instructorId !== fac.id)) {
      res.status(403).json({ error: 'You can only mark attendance for your assigned courses.' });
      return;
    }
  }

  let updatedCount = 0;
  for (const item of entries) {
    const studentId = String(item.studentId || '');
    const status = item.status as 'present' | 'absent' | 'late';
    if (!studentId || !['present', 'absent', 'late'].includes(status)) continue;

    const existing = db.attendance.find(
      (a) => a.studentId === studentId && a.courseId === courseId && a.date === date
    );
    if (existing) {
      existing.status = status;
      existing.markedBy = req.authUser!.id;
    } else {
      db.attendance.push({
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        studentId,
        courseId,
        date,
        status,
        markedBy: req.authUser!.id,
        semester: course.semester,
      });
    }
    updatedCount++;

    // Check low attendance warning threshold
    if (status === 'absent') {
      const stuAtt = db.attendance.filter((a) => a.studentId === studentId && a.courseId === courseId);
      const attended = stuAtt.filter((a) => a.status === 'present' || a.status === 'late').length;
      const pct = stuAtt.length > 0 ? Math.round((attended / stuAtt.length) * 100) : 100;
      if (pct < db.settings.minAttendancePercent) {
        const stu = db.students.find((s) => s.id === studentId);
        if (stu) {
          createNotification(
            stu.userId,
            `Attendance Alert: ${course.code}`,
            `Your attendance in ${course.code} (${course.title}) dropped to ${pct}%, below the ${db.settings.minAttendancePercent}% threshold.`,
            'attendance'
          );
        }
      }
    }
  }

  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Marked attendance for ${course.code} (${date})`, 'Attendance');
  res.json({ ok: true, updatedCount });
});

// --- TIMETABLES WITH CONFLICT DETECTION ---
function timesOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  return startA < endB && startB < endA;
}

router.get('/timetables', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  let slots = db.timetables;

  if (req.authUser!.role === 'student') {
    const stu = db.students.find((s) => s.userId === req.authUser!.id);
    if (stu) {
      const enrolled = new Set(db.enrollments.filter((e) => e.studentId === stu.id).map((e) => e.courseId));
      slots = slots.filter((t) => enrolled.has(t.courseId));
    }
  } else if (req.authUser!.role === 'faculty' && req.query.mySchedule === 'true') {
    const fac = db.faculty.find((f) => f.userId === req.authUser!.id);
    if (fac) slots = slots.filter((t) => t.facultyId === fac.id);
  }

  const enriched = slots.map((t) => {
    const crs = db.courses.find((c) => c.id === t.courseId);
    const fac = db.faculty.find((f) => f.id === t.facultyId);
    const dept = db.departments.find((d) => d.id === t.departmentId);
    return {
      ...t,
      courseCode: crs?.code || '',
      courseTitle: crs?.title || '',
      facultyName: fac?.name || '',
      departmentCode: dept?.code || '',
    };
  });
  res.json({ timetables: enriched });
});

router.post('/timetables', requireAuth, requireRole('super_admin', 'university_admin'), (req: AuthenticatedRequest, res) => {
  const { courseId, facultyId, classroom, day, startTime, endTime, color } = req.body || {};
  if (!courseId || !facultyId || !classroom || !day || !startTime || !endTime) {
    res.status(400).json({ error: 'All schedule fields are required.' });
    return;
  }
  if (startTime >= endTime) {
    res.status(400).json({ error: 'End time must be after start time.' });
    return;
  }
  const db = getDb();
  const course = db.courses.find((c) => c.id === courseId);
  if (!course) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }

  const roomConflict = db.timetables.find(
    (t) =>
      t.day === day &&
      t.classroom.toLowerCase() === String(classroom).toLowerCase().trim() &&
      timesOverlap(startTime, endTime, t.startTime, t.endTime)
  );
  if (roomConflict) {
    res.status(409).json({
      error: `Classroom conflict: ${classroom} is already booked on ${day} from ${roomConflict.startTime} to ${roomConflict.endTime}.`,
    });
    return;
  }

  const facultyConflict = db.timetables.find(
    (t) => t.day === day && t.facultyId === facultyId && timesOverlap(startTime, endTime, t.startTime, t.endTime)
  );
  if (facultyConflict) {
    res.status(409).json({
      error: `Faculty conflict: Instructor already has a class on ${day} from ${facultyConflict.startTime} to ${facultyConflict.endTime}.`,
    });
    return;
  }

  const slot = {
    id: `tt-${Date.now()}`,
    courseId,
    facultyId,
    departmentId: course.departmentId,
    semester: course.semester,
    classroom: String(classroom).trim(),
    day,
    startTime,
    endTime,
    color: color || '#1E40AF',
  };
  db.timetables.push(slot);
  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Scheduled ${course.code} on ${day} ${startTime}-${endTime}`, 'Timetable');
  res.status(201).json({ slot });
});

router.delete('/timetables/:id', requireAuth, requireRole('super_admin', 'university_admin'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const idx = db.timetables.findIndex((t) => t.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Timetable slot not found.' });
    return;
  }
  db.timetables.splice(idx, 1);
  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, 'Deleted timetable schedule slot', 'Timetable');
  res.json({ ok: true });
});

// --- ASSIGNMENTS & SUBMISSIONS ---
router.get('/assignments', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  let list = db.assignments;
  const student = req.authUser!.role === 'student' ? db.students.find((s) => s.userId === req.authUser!.id) : undefined;
  const faculty = req.authUser!.role === 'faculty' ? db.faculty.find((f) => f.userId === req.authUser!.id) : undefined;

  if (student) {
    const enrolled = new Set(db.enrollments.filter((e) => e.studentId === student.id).map((e) => e.courseId));
    list = list.filter((a) => enrolled.has(a.courseId));
  } else if (faculty) {
    const assigned = new Set(faculty.assignedCourseIds);
    list = list.filter((a) => assigned.has(a.courseId) || a.facultyId === faculty.id);
  }

  const enriched = list.map((a) => {
    const crs = db.courses.find((c) => c.id === a.courseId);
    const subs = db.submissions.filter((s) => s.assignmentId === a.id);
    const mySubmission = student ? subs.find((s) => s.studentId === student.id) : undefined;
    return {
      ...a,
      courseCode: crs?.code || '',
      courseTitle: crs?.title || '',
      submissionCount: subs.length,
      mySubmission,
    };
  });

  res.json({ assignments: enriched });
});

router.post('/assignments', requireAuth, requireRole('super_admin', 'university_admin', 'faculty'), (req: AuthenticatedRequest, res) => {
  const { courseId, title, description, deadline, totalMarks, attachments } = req.body || {};
  if (!courseId || !title || !deadline) {
    res.status(400).json({ error: 'Course, title, and deadline are required.' });
    return;
  }
  const db = getDb();
  const fac = db.faculty.find((f) => f.userId === req.authUser!.id);
  const course = db.courses.find((c) => c.id === courseId);
  if (!course) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }
  if (req.authUser!.role === 'faculty' && fac && !fac.assignedCourseIds.includes(course.id) && course.instructorId !== fac.id) {
    res.status(403).json({ error: 'You may only create assignments for your assigned courses.' });
    return;
  }

  const assignment = {
    id: `asg-${Date.now()}`,
    courseId,
    facultyId: fac?.id || course.instructorId,
    title: String(title).trim(),
    description: String(description || ''),
    deadline: String(deadline),
    totalMarks: Number(totalMarks) || 100,
    attachments: Array.isArray(attachments) ? attachments : [],
    createdAt: new Date().toISOString(),
  };
  db.assignments.unshift(assignment);

  // Notify enrolled students
  const enrolled = db.enrollments.filter((e) => e.courseId === course.id);
  for (const e of enrolled) {
    const stu = db.students.find((s) => s.id === e.studentId);
    if (stu) {
      createNotification(
        stu.userId,
        `New Assignment: ${course.code}`,
        `${assignment.title} is due on ${assignment.deadline.slice(0, 10)}.`,
        'assignment'
      );
    }
  }

  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Created assignment "${assignment.title}" for ${course.code}`, 'Assignments');
  res.status(201).json({ assignment });
});

router.delete('/assignments/:id', requireAuth, requireRole('super_admin', 'university_admin', 'faculty'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const idx = db.assignments.findIndex((a) => a.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Assignment not found.' });
    return;
  }
  db.assignments.splice(idx, 1);
  db.submissions = db.submissions.filter((s) => s.assignmentId !== req.params.id);
  saveDb();
  res.json({ ok: true });
});

router.get('/submissions', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  let list = db.submissions;
  if (req.authUser!.role === 'student') {
    const stu = db.students.find((s) => s.userId === req.authUser!.id);
    list = stu ? list.filter((s) => s.studentId === stu.id) : [];
  } else if (req.authUser!.role === 'faculty') {
    const fac = db.faculty.find((f) => f.userId === req.authUser!.id);
    const assigned = new Set(fac?.assignedCourseIds || []);
    list = list.filter((s) => assigned.has(s.courseId));
  }
  if (req.query.assignmentId) {
    list = list.filter((s) => s.assignmentId === req.query.assignmentId);
  }
  const enriched = list.map((s) => {
    const stu = db.students.find((st) => st.id === s.studentId);
    const asg = db.assignments.find((a) => a.id === s.assignmentId);
    const crs = db.courses.find((c) => c.id === s.courseId);
    return {
      ...s,
      studentName: stu?.name || '',
      registrationNumber: stu?.registrationNumber || '',
      assignmentTitle: asg?.title || '',
      totalMarks: asg?.totalMarks || 100,
      courseCode: crs?.code || '',
    };
  });
  res.json({ submissions: enriched });
});

router.post('/submissions', requireAuth, requireRole('student'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const stu = db.students.find((s) => s.userId === req.authUser!.id);
  if (!stu) {
    res.status(404).json({ error: 'Student profile not found.' });
    return;
  }
  const { assignmentId, files, notes } = req.body || {};
  const assignment = db.assignments.find((a) => a.id === assignmentId);
  if (!assignment) {
    res.status(404).json({ error: 'Assignment not found.' });
    return;
  }

  const now = new Date();
  const isLate = now.getTime() > new Date(assignment.deadline).getTime();
  const existing = db.submissions.find((s) => s.assignmentId === assignment.id && s.studentId === stu.id);
  if (existing) {
    existing.files = Array.isArray(files) && files.length ? files : existing.files;
    existing.notes = notes ?? existing.notes;
    existing.submittedAt = now.toISOString();
    existing.status = isLate ? 'late_submission' : 'submitted';
    saveDb();
    res.json({ submission: existing });
    return;
  }

  const submission = {
    id: `sub-${Date.now()}`,
    assignmentId: assignment.id,
    studentId: stu.id,
    courseId: assignment.courseId,
    files: Array.isArray(files) ? files : [],
    notes: String(notes || ''),
    submittedAt: now.toISOString(),
    status: (isLate ? 'late_submission' : 'submitted') as 'late_submission' | 'submitted',
  };
  db.submissions.unshift(submission);
  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Submitted assignment "${assignment.title}"`, 'Assignments');
  res.status(201).json({ submission });
});

router.put('/submissions/:id/grade', requireAuth, requireRole('super_admin', 'university_admin', 'faculty'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const sub = db.submissions.find((s) => s.id === req.params.id);
  if (!sub) {
    res.status(404).json({ error: 'Submission not found.' });
    return;
  }
  const { marks, feedback, status } = req.body || {};
  if (typeof marks === 'number') sub.marks = marks;
  if (typeof feedback === 'string') sub.feedback = feedback;
  sub.status = status || 'graded';
  saveDb();

  const stu = db.students.find((s) => s.id === sub.studentId);
  const asg = db.assignments.find((a) => a.id === sub.assignmentId);
  if (stu && asg) {
    createNotification(
      stu.userId,
      `Assignment Graded: ${asg.title}`,
      `Score: ${sub.marks ?? '-'}/${asg.totalMarks}. ${sub.feedback ? `Feedback: ${sub.feedback}` : ''}`,
      'assignment'
    );
  }
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Graded submission ${sub.id}`, 'Assignments');
  res.json({ submission: sub });
});

// --- EXAMINATIONS & RESULTS ---
router.get('/examinations', requireAuth, (_req, res) => {
  const db = getDb();
  const enriched = db.examinations.map((e) => {
    const crs = db.courses.find((c) => c.id === e.courseId);
    return {
      ...e,
      courseCode: crs?.code || '',
      courseTitle: crs?.title || '',
    };
  });
  res.json({ examinations: enriched });
});

router.post('/examinations', requireAuth, requireRole('super_admin', 'university_admin', 'faculty'), (req: AuthenticatedRequest, res) => {
  const { courseId, title, examType, date, startTime, room, totalMarks, semester, published } = req.body || {};
  if (!courseId || !title || !date || !room) {
    res.status(400).json({ error: 'Course, title, date, and room are required.' });
    return;
  }
  const db = getDb();
  const exam = {
    id: `exm-${Date.now()}`,
    courseId,
    title: String(title).trim(),
    examType: examType || 'midterm',
    date: String(date),
    startTime: String(startTime || '09:00'),
    room: String(room),
    totalMarks: Number(totalMarks) || 100,
    semester: Number(semester) || 5,
    published: Boolean(published),
  };
  db.examinations.unshift(exam);
  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Created examination "${exam.title}"`, 'Examinations');
  res.status(201).json({ examination: exam });
});

router.get('/results', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  let list = db.results;

  if (req.authUser!.role === 'student') {
    const stu = db.students.find((s) => s.userId === req.authUser!.id);
    list = stu ? list.filter((r) => r.studentId === stu.id && r.published) : [];
  } else if (req.authUser!.role === 'faculty') {
    const fac = db.faculty.find((f) => f.userId === req.authUser!.id);
    const assigned = new Set(fac?.assignedCourseIds || []);
    list = list.filter((r) => assigned.has(r.courseId));
  }

  const enriched = list.map((r) => {
    const stu = db.students.find((s) => s.id === r.studentId);
    const crs = db.courses.find((c) => c.id === r.courseId);
    return {
      ...r,
      studentName: stu?.name || '',
      registrationNumber: stu?.registrationNumber || '',
      courseCode: crs?.code || '',
      courseTitle: crs?.title || '',
      creditHours: crs?.creditHours || 3,
    };
  });
  res.json({ results: enriched });
});

router.post('/results', requireAuth, requireRole('super_admin', 'university_admin', 'faculty'), (req: AuthenticatedRequest, res) => {
  const { studentId, courseId, obtainedMarks, totalMarks, semester, published, examinationId } = req.body || {};
  if (!studentId || !courseId || obtainedMarks === undefined) {
    res.status(400).json({ error: 'Student, course, and obtained marks are required.' });
    return;
  }
  const db = getDb();
  const course = db.courses.find((c) => c.id === courseId);
  if (!course) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }
  if (req.authUser!.role === 'faculty') {
    const fac = db.faculty.find((f) => f.userId === req.authUser!.id);
    if (!fac || (!fac.assignedCourseIds.includes(course.id) && course.instructorId !== fac.id)) {
      res.status(403).json({ error: 'You may only enter marks for your assigned courses.' });
      return;
    }
  }

  const total = Number(totalMarks) || 100;
  const obtained = Math.max(0, Math.min(total, Number(obtainedMarks)));
  const calc = calculateGradeFromScale(obtained, total, db.settings.gradingScale);

  const existing = db.results.find((r) => r.studentId === studentId && r.courseId === courseId && r.semester === (Number(semester) || course.semester));
  if (existing) {
    existing.obtainedMarks = obtained;
    existing.totalMarks = total;
    existing.grade = calc.grade;
    existing.gradePoints = calc.gradePoints;
    existing.published = published ?? existing.published;
    existing.updatedAt = new Date().toISOString().slice(0, 10);
    saveDb();
    res.json({ result: existing });
    return;
  }

  const result = {
    id: `res-${Date.now()}`,
    examinationId,
    studentId,
    courseId,
    obtainedMarks: obtained,
    totalMarks: total,
    grade: calc.grade,
    gradePoints: calc.gradePoints,
    semester: Number(semester) || course.semester,
    published: published !== false,
    updatedAt: new Date().toISOString().slice(0, 10),
  };
  db.results.unshift(result);
  saveDb();

  const stu = db.students.find((s) => s.id === studentId);
  if (stu && result.published) {
    createNotification(
      stu.userId,
      `Result Published: ${course.code}`,
      `Your result for ${course.code} (${course.title}) is published: ${obtained}/${total} (Grade ${calc.grade}).`,
      'examination'
    );
  }
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Recorded result for ${course.code} (${calc.grade})`, 'Examinations');
  res.status(201).json({ result });
});

router.put('/results/publish-all', requireAuth, requireRole('super_admin', 'university_admin'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  for (const r of db.results) r.published = true;
  for (const e of db.examinations) e.published = true;
  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, 'Published all pending examination results', 'Examinations');
  res.json({ ok: true });
});

export default router;
