import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import {
  calculateGradeFromScale,
  getDb,
  logActivity,
  resetDbToSeed,
  saveDb,
} from '../db/store.ts';
import {
  type AuthenticatedRequest,
  requireAuth,
  requireRole,
  sanitizeUser,
} from '../middleware/auth.ts';

const router = Router();

// --- USERS & ROLES (Super Admin) ---
router.get('/users', requireAuth, requireRole('super_admin', 'university_admin'), (_req, res) => {
  const db = getDb();
  res.json({ users: db.users.map(sanitizeUser) });
});

router.post('/users/admin', requireAuth, requireRole('super_admin'), (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    name: z.string().min(2),
    email: z.string().email(),
    password: z.string().min(6),
    role: z.enum(['super_admin', 'university_admin']),
    phone: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid admin details.' });
    return;
  }
  const db = getDb();
  const email = parsed.data.email.toLowerCase().trim();
  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    res.status(409).json({ error: 'Email already exists.' });
    return;
  }
  const newUser = {
    id: `usr-${Date.now()}`,
    name: parsed.data.name.trim(),
    email,
    passwordHash: bcrypt.hashSync(parsed.data.password, 10),
    role: parsed.data.role,
    phone: parsed.data.phone || '',
    avatarUrl: '/src/assets/images/avatar_university_admin_1797070541079.jpg',
    departmentName: 'University Administration',
    status: 'active' as const,
    isDemo: false,
    createdAt: new Date().toISOString(),
  };
  db.users.push(newUser);
  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Created ${parsed.data.role} account (${email})`, 'Administration');
  res.status(201).json({ user: sanitizeUser(newUser) });
});

router.put('/users/:id/status', requireAuth, requireRole('super_admin'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const target = db.users.find((u) => u.id === req.params.id);
  if (!target) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  if (target.id === req.authUser!.id) {
    res.status(400).json({ error: 'You cannot deactivate your own active session.' });
    return;
  }
  target.status = req.body?.status === 'inactive' ? 'inactive' : 'active';
  if (req.body?.role && ['super_admin', 'university_admin', 'faculty', 'student'].includes(req.body.role)) {
    target.role = req.body.role;
  }
  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Updated user ${target.email} status to ${target.status}`, 'Administration');
  res.json({ user: sanitizeUser(target) });
});

// --- DEPARTMENTS ---
router.get('/departments', requireAuth, (_req, res) => {
  const db = getDb();
  const enriched = db.departments.map((d) => ({
    ...d,
    studentCount: db.students.filter((s) => s.departmentId === d.id).length,
    facultyCount: db.faculty.filter((f) => f.departmentId === d.id).length,
    courseCount: db.courses.filter((c) => c.departmentId === d.id).length,
  }));
  res.json({ departments: enriched });
});

router.post('/departments', requireAuth, requireRole('super_admin', 'university_admin'), (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    name: z.string().min(2),
    code: z.string().min(2).max(12),
    headOfDepartmentId: z.string().optional(),
    degreePrograms: z.array(z.string()).default([]),
    description: z.string().default(''),
    establishedYear: z.number().int().min(1900).max(2100).default(2026),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid department details.' });
    return;
  }
  const db = getDb();
  const code = parsed.data.code.toUpperCase().trim();
  if (db.departments.some((d) => d.code === code)) {
    res.status(409).json({ error: `Department code ${code} already exists.` });
    return;
  }
  const hod = db.faculty.find((f) => f.id === parsed.data.headOfDepartmentId);
  const dept = {
    id: `dept-${Date.now()}`,
    name: parsed.data.name.trim(),
    code,
    headOfDepartmentId: hod?.id,
    headOfDepartmentName: hod?.name || 'Unassigned',
    degreePrograms: parsed.data.degreePrograms,
    description: parsed.data.description,
    establishedYear: parsed.data.establishedYear,
  };
  db.departments.push(dept);
  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Created department ${dept.code}`, 'Departments');
  res.status(201).json({ department: dept });
});

router.put('/departments/:id', requireAuth, requireRole('super_admin', 'university_admin'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const dept = db.departments.find((d) => d.id === req.params.id);
  if (!dept) {
    res.status(404).json({ error: 'Department not found.' });
    return;
  }
  const { name, code, headOfDepartmentId, degreePrograms, description, establishedYear } = req.body || {};
  if (typeof name === 'string' && name.trim()) dept.name = name.trim();
  if (typeof code === 'string' && code.trim()) dept.code = code.toUpperCase().trim();
  if (typeof description === 'string') dept.description = description;
  if (Array.isArray(degreePrograms)) dept.degreePrograms = degreePrograms.map(String);
  if (typeof establishedYear === 'number') dept.establishedYear = establishedYear;
  if (headOfDepartmentId !== undefined) {
    const hod = db.faculty.find((f) => f.id === headOfDepartmentId);
    dept.headOfDepartmentId = hod?.id;
    dept.headOfDepartmentName = hod?.name || 'Unassigned';
  }
  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Updated department ${dept.code}`, 'Departments');
  res.json({ department: dept });
});

router.delete('/departments/:id', requireAuth, requireRole('super_admin', 'university_admin'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const idx = db.departments.findIndex((d) => d.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Department not found.' });
    return;
  }
  const hasStudents = db.students.some((s) => s.departmentId === req.params.id);
  const hasCourses = db.courses.some((c) => c.departmentId === req.params.id);
  if (hasStudents || hasCourses) {
    res.status(409).json({ error: 'Cannot delete a department with active students or courses.' });
    return;
  }
  const removed = db.departments.splice(idx, 1)[0];
  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Deleted department ${removed.code}`, 'Departments');
  res.json({ ok: true });
});

// --- COURSES ---
router.get('/courses', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  let list = db.courses;
  if (req.authUser!.role === 'student') {
    const stu = db.students.find((s) => s.userId === req.authUser!.id);
    if (req.query.enrolledOnly === 'true' && stu) {
      const enrolledIds = new Set(db.enrollments.filter((e) => e.studentId === stu.id).map((e) => e.courseId));
      list = list.filter((c) => enrolledIds.has(c.id));
    }
  }
  const enriched = list.map((c) => {
    const dept = db.departments.find((d) => d.id === c.departmentId);
    const instructor = db.faculty.find((f) => f.id === c.instructorId);
    const enrolledCount = db.enrollments.filter((e) => e.courseId === c.id).length;
    return {
      ...c,
      departmentName: dept?.name || '',
      departmentCode: dept?.code || '',
      instructorName: instructor?.name || 'TBA',
      enrolledCount,
    };
  });
  res.json({ courses: enriched });
});

router.get('/courses/:id', requireAuth, (req, res) => {
  const db = getDb();
  const course = db.courses.find((c) => c.id === req.params.id);
  if (!course) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }
  const dept = db.departments.find((d) => d.id === course.departmentId);
  const instructor = db.faculty.find((f) => f.id === course.instructorId);
  const enrolls = db.enrollments.filter((e) => e.courseId === course.id);
  const enrolledStudents = enrolls
    .map((e) => db.students.find((s) => s.id === e.studentId))
    .filter(Boolean);

  res.json({
    course: {
      ...course,
      departmentName: dept?.name || '',
      instructorName: instructor?.name || 'TBA',
      enrolledCount: enrolledStudents.length,
    },
    enrolledStudents,
  });
});

router.post('/courses', requireAuth, requireRole('super_admin', 'university_admin'), (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    title: z.string().min(2),
    code: z.string().min(2),
    creditHours: z.number().min(1).max(6),
    departmentId: z.string(),
    instructorId: z.string(),
    semester: z.number().int().min(1).max(12),
    prerequisites: z.array(z.string()).default([]),
    description: z.string().default(''),
    learningObjectives: z.array(z.string()).default([]),
    capacity: z.number().int().min(5).max(500).default(60),
    outlineUrl: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid course details.' });
    return;
  }
  const db = getDb();
  const code = parsed.data.code.toUpperCase().trim();
  if (db.courses.some((c) => c.code === code)) {
    res.status(409).json({ error: `Course code ${code} already exists.` });
    return;
  }
  const course = {
    id: `crs-${Date.now()}`,
    ...parsed.data,
    code,
    materials: [],
  };
  db.courses.push(course);
  const fac = db.faculty.find((f) => f.id === course.instructorId);
  if (fac && !fac.assignedCourseIds.includes(course.id)) {
    fac.assignedCourseIds.push(course.id);
  }
  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Created course ${course.code}`, 'Courses');
  res.status(201).json({ course });
});

router.put('/courses/:id', requireAuth, requireRole('super_admin', 'university_admin', 'faculty'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const course = db.courses.find((c) => c.id === req.params.id);
  if (!course) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }
  if (req.authUser!.role === 'faculty') {
    const fac = db.faculty.find((f) => f.userId === req.authUser!.id);
    if (!fac || course.instructorId !== fac.id) {
      res.status(403).json({ error: 'You may only update courses assigned to you.' });
      return;
    }
  }
  const { title, creditHours, instructorId, semester, description, learningObjectives, capacity, prerequisites, outlineUrl, newMaterial } =
    req.body || {};
  if (typeof title === 'string' && title.trim()) course.title = title.trim();
  if (typeof creditHours === 'number') course.creditHours = creditHours;
  if (typeof semester === 'number') course.semester = semester;
  if (typeof description === 'string') course.description = description;
  if (typeof capacity === 'number') course.capacity = capacity;
  if (typeof outlineUrl === 'string') course.outlineUrl = outlineUrl;
  if (Array.isArray(learningObjectives)) course.learningObjectives = learningObjectives.map(String);
  if (Array.isArray(prerequisites)) course.prerequisites = prerequisites.map(String);
  if (typeof instructorId === 'string' && req.authUser!.role !== 'faculty') {
    course.instructorId = instructorId;
    const fac = db.faculty.find((f) => f.id === instructorId);
    if (fac && !fac.assignedCourseIds.includes(course.id)) {
      fac.assignedCourseIds.push(course.id);
    }
  }
  if (newMaterial && typeof newMaterial.title === 'string') {
    course.materials.push({
      id: `mat-${Date.now()}`,
      title: newMaterial.title,
      type: String(newMaterial.type || 'PDF'),
      url: String(newMaterial.url || '#'),
      uploadedAt: new Date().toISOString().slice(0, 10),
    });
  }
  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Updated course ${course.code}`, 'Courses');
  res.json({ course });
});

router.delete('/courses/:id', requireAuth, requireRole('super_admin', 'university_admin'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const idx = db.courses.findIndex((c) => c.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }
  const removed = db.courses.splice(idx, 1)[0];
  db.enrollments = db.enrollments.filter((e) => e.courseId !== removed.id);
  for (const f of db.faculty) {
    f.assignedCourseIds = f.assignedCourseIds.filter((id) => id !== removed.id);
  }
  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Deleted course ${removed.code}`, 'Courses');
  res.json({ ok: true });
});

// --- ENROLLMENTS ---
router.get('/enrollments', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  let list = db.enrollments;
  if (req.authUser!.role === 'student') {
    const stu = db.students.find((s) => s.userId === req.authUser!.id);
    list = stu ? list.filter((e) => e.studentId === stu.id) : [];
  }
  res.json({ enrollments: list });
});

router.post('/enrollments', requireAuth, requireRole('super_admin', 'university_admin', 'student'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  let studentId = String(req.body?.studentId || '');
  const courseId = String(req.body?.courseId || '');
  if (req.authUser!.role === 'student') {
    const stu = db.students.find((s) => s.userId === req.authUser!.id);
    if (!stu) {
      res.status(404).json({ error: 'Student profile not found.' });
      return;
    }
    studentId = stu.id;
  }
  const student = db.students.find((s) => s.id === studentId);
  const course = db.courses.find((c) => c.id === courseId);
  if (!student || !course) {
    res.status(404).json({ error: 'Student or course not found.' });
    return;
  }
  if (db.enrollments.some((e) => e.studentId === student.id && e.courseId === course.id)) {
    res.status(409).json({ error: 'Student is already enrolled in this course.' });
    return;
  }
  const currentEnrolled = db.enrollments.filter((e) => e.courseId === course.id).length;
  if (currentEnrolled >= course.capacity) {
    res.status(409).json({ error: 'Course capacity reached.' });
    return;
  }
  const activeSess = db.academicSessions.find((s) => s.active) || db.academicSessions[0];
  const enrollment = {
    id: `enr-${Date.now()}`,
    studentId: student.id,
    courseId: course.id,
    sessionId: activeSess?.id || student.sessionId,
    semester: student.semester,
    enrolledAt: new Date().toISOString().slice(0, 10),
  };
  db.enrollments.push(enrollment);
  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Enrolled ${student.registrationNumber} in ${course.code}`, 'Enrollments');
  res.status(201).json({ enrollment });
});

// --- STUDENTS ---
router.get('/students', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  let list = db.students;
  if (req.authUser!.role === 'student') {
    list = list.filter((s) => s.userId === req.authUser!.id);
  } else if (req.authUser!.role === 'faculty') {
    const fac = db.faculty.find((f) => f.userId === req.authUser!.id);
    const assigned = new Set(fac?.assignedCourseIds || []);
    const stuIds = new Set(db.enrollments.filter((e) => assigned.has(e.courseId)).map((e) => e.studentId));
    list = list.filter((s) => stuIds.has(s.id));
  }

  const enriched = list.map((s) => {
    const dept = db.departments.find((d) => d.id === s.departmentId);
    const att = db.attendance.filter((a) => a.studentId === s.id);
    const attPresent = att.filter((a) => a.status === 'present' || a.status === 'late').length;
    const attendancePercent = att.length > 0 ? Math.round((attPresent / att.length) * 100) : 100;
    const resItems = db.results.filter((r) => r.studentId === s.id && r.published);
    let wPts = 0;
    let credits = 0;
    for (const r of resItems) {
      const c = db.courses.find((crs) => crs.id === r.courseId);
      const ch = c?.creditHours || 3;
      wPts += r.gradePoints * ch;
      credits += ch;
    }
    const cgpa = credits > 0 ? Math.round((wPts / credits) * 100) / 100 : 0;
    return {
      ...s,
      departmentName: dept?.name || '',
      departmentCode: dept?.code || '',
      attendancePercent,
      cgpa,
    };
  });

  res.json({ students: enriched });
});

router.get('/students/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const student = db.students.find((s) => s.id === req.params.id);
  if (!student) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }
  if (req.authUser!.role === 'student' && student.userId !== req.authUser!.id) {
    res.status(403).json({ error: 'You may only access your own student profile.' });
    return;
  }
  const dept = db.departments.find((d) => d.id === student.departmentId);
  const enrolls = db.enrollments.filter((e) => e.studentId === student.id);
  const enrolledCourses = enrolls.map((e) => db.courses.find((c) => c.id === e.courseId)).filter(Boolean);
  const attendanceHistory = db.attendance.filter((a) => a.studentId === student.id);
  const results = db.results.filter((r) => r.studentId === student.id);
  const fees = db.feeRecords.filter((f) => f.studentId === student.id);

  res.json({
    student: {
      ...student,
      departmentName: dept?.name || '',
      departmentCode: dept?.code || '',
    },
    enrolledCourses,
    attendanceHistory,
    results,
    fees,
  });
});

router.post('/students', requireAuth, requireRole('super_admin', 'university_admin'), (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    name: z.string().min(2),
    email: z.string().email(),
    phone: z.string().default(''),
    registrationNumber: z.string().min(3),
    departmentId: z.string(),
    degreeProgram: z.string().min(2),
    semester: z.number().int().min(1).max(12).default(1),
    sessionId: z.string().optional(),
    academicStatus: z.enum(['active', 'probation', 'graduated', 'suspended', 'inactive']).default('active'),
    guardianName: z.string().default(''),
    guardianPhone: z.string().default(''),
    guardianRelation: z.string().default('Guardian'),
    address: z.string().default(''),
    avatarUrl: z.string().optional(),
    courseIds: z.array(z.string()).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid student record.' });
    return;
  }
  const db = getDb();
  const email = parsed.data.email.toLowerCase().trim();
  const regNo = parsed.data.registrationNumber.toUpperCase().trim();
  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    res.status(409).json({ error: 'A user with this email already exists.' });
    return;
  }
  if (db.students.some((s) => s.registrationNumber === regNo)) {
    res.status(409).json({ error: 'Registration number already exists.' });
    return;
  }
  const dept = db.departments.find((d) => d.id === parsed.data.departmentId);
  const activeSess = db.academicSessions.find((s) => s.active) || db.academicSessions[0];
  const userId = `usr-${Date.now()}`;
  const avatar = parsed.data.avatarUrl || '/src/assets/images/avatar_university_student_1797070541588.jpg';

  db.users.push({
    id: userId,
    name: parsed.data.name.trim(),
    email,
    passwordHash: bcrypt.hashSync('Campus360!2026', 10),
    role: 'student',
    phone: parsed.data.phone,
    avatarUrl: avatar,
    departmentId: parsed.data.departmentId,
    departmentName: dept?.name,
    status: 'active',
    isDemo: false,
    createdAt: new Date().toISOString(),
  });

  const student = {
    id: `stu-${Date.now()}`,
    userId,
    name: parsed.data.name.trim(),
    email,
    phone: parsed.data.phone,
    avatarUrl: avatar,
    registrationNumber: regNo,
    departmentId: parsed.data.departmentId,
    degreeProgram: parsed.data.degreeProgram,
    semester: parsed.data.semester,
    sessionId: parsed.data.sessionId || activeSess?.id || 'sess-2026-fall',
    enrollmentDate: new Date().toISOString().slice(0, 10),
    academicStatus: parsed.data.academicStatus,
    guardianName: parsed.data.guardianName,
    guardianPhone: parsed.data.guardianPhone,
    guardianRelation: parsed.data.guardianRelation,
    address: parsed.data.address,
    isDemo: false,
  };
  db.students.push(student);

  if (parsed.data.courseIds?.length) {
    for (const cid of parsed.data.courseIds) {
      db.enrollments.push({
        id: `enr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        studentId: student.id,
        courseId: cid,
        sessionId: student.sessionId,
        semester: student.semester,
        enrolledAt: student.enrollmentDate,
      });
    }
  }

  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Enrolled student ${student.registrationNumber}`, 'Students');
  res.status(201).json({ student });
});

router.post('/students/import', requireAuth, requireRole('super_admin', 'university_admin'), (req: AuthenticatedRequest, res) => {
  const rows = Array.isArray(req.body?.students) ? req.body.students : [];
  if (rows.length === 0 || rows.length > 200) {
    res.status(400).json({ error: 'Provide between 1 and 200 student rows to import.' });
    return;
  }
  const db = getDb();
  const activeSess = db.academicSessions.find((s) => s.active) || db.academicSessions[0];
  let imported = 0;
  const skipped: string[] = [];

  for (const r of rows) {
    const name = String(r.name || '').trim();
    const email = String(r.email || '').toLowerCase().trim();
    const regNo = String(r.registrationNumber || '').toUpperCase().trim();
    if (!name || !email || !regNo) {
      skipped.push(regNo || email || 'Empty row');
      continue;
    }
    if (db.users.some((u) => u.email === email) || db.students.some((s) => s.registrationNumber === regNo)) {
      skipped.push(regNo);
      continue;
    }
    const dept = db.departments.find((d) => d.code === String(r.departmentCode || '').toUpperCase() || d.id === r.departmentId) || db.departments[0];
    const userId = `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const avatar = '/src/assets/images/avatar_university_student_1797070541588.jpg';

    db.users.push({
      id: userId,
      name,
      email,
      passwordHash: bcrypt.hashSync('Campus360!2026', 10),
      role: 'student',
      phone: String(r.phone || ''),
      avatarUrl: avatar,
      departmentId: dept.id,
      departmentName: dept.name,
      status: 'active',
      createdAt: new Date().toISOString(),
    });
    db.students.push({
      id: `stu-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      userId,
      name,
      email,
      phone: String(r.phone || ''),
      avatarUrl: avatar,
      registrationNumber: regNo,
      departmentId: dept.id,
      degreeProgram: String(r.degreeProgram || dept.degreePrograms[0] || 'BS Computer Science'),
      semester: Number(r.semester) || 1,
      sessionId: activeSess?.id || 'sess-2026-fall',
      enrollmentDate: new Date().toISOString().slice(0, 10),
      academicStatus: 'active',
      guardianName: String(r.guardianName || ''),
      guardianPhone: String(r.guardianPhone || ''),
      guardianRelation: 'Guardian',
      address: String(r.address || ''),
    });
    imported++;
  }
  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Bulk imported ${imported} students via CSV`, 'Students');
  res.json({ imported, skipped });
});

router.put('/students/:id', requireAuth, requireRole('super_admin', 'university_admin'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const student = db.students.find((s) => s.id === req.params.id);
  if (!student) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }
  const fields = ['name', 'phone', 'departmentId', 'degreeProgram', 'semester', 'sessionId', 'academicStatus', 'guardianName', 'guardianPhone', 'guardianRelation', 'address', 'avatarUrl'] as const;
  for (const key of fields) {
    if (req.body?.[key] !== undefined) {
      (student as unknown as Record<string, unknown>)[key] = req.body[key];
    }
  }
  const user = db.users.find((u) => u.id === student.userId);
  if (user) {
    user.name = student.name;
    user.phone = student.phone;
    user.avatarUrl = student.avatarUrl;
    user.status = student.academicStatus === 'inactive' || student.academicStatus === 'suspended' ? 'inactive' : 'active';
  }
  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Updated student ${student.registrationNumber}`, 'Students');
  res.json({ student });
});

router.delete('/students/:id', requireAuth, requireRole('super_admin', 'university_admin'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const idx = db.students.findIndex((s) => s.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }
  const removed = db.students.splice(idx, 1)[0];
  db.users = db.users.filter((u) => u.id !== removed.userId);
  db.enrollments = db.enrollments.filter((e) => e.studentId !== removed.id);
  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Removed student ${removed.registrationNumber}`, 'Students');
  res.json({ ok: true });
});

// --- FACULTY ---
router.get('/faculty', requireAuth, (_req, res) => {
  const db = getDb();
  const enriched = db.faculty.map((f) => {
    const dept = db.departments.find((d) => d.id === f.departmentId);
    const courses = db.courses.filter((c) => f.assignedCourseIds.includes(c.id) || c.instructorId === f.id);
    const totalCreditHours = courses.reduce((sum, c) => sum + c.creditHours, 0);
    return {
      ...f,
      departmentName: dept?.name || '',
      departmentCode: dept?.code || '',
      assignedCourses: courses,
      totalCreditHours,
    };
  });
  res.json({ faculty: enriched });
});

router.post('/faculty', requireAuth, requireRole('super_admin', 'university_admin'), (req: AuthenticatedRequest, res) => {
  const schema = z.object({
    name: z.string().min(2),
    email: z.string().email(),
    phone: z.string().default(''),
    employeeId: z.string().min(3),
    departmentId: z.string(),
    designation: z.string().min(2),
    qualification: z.string().min(2),
    officeHours: z.string().default('By Appointment'),
    joiningDate: z.string().optional(),
    assignedCourseIds: z.array(z.string()).default([]),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid faculty member details.' });
    return;
  }
  const db = getDb();
  const email = parsed.data.email.toLowerCase().trim();
  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    res.status(409).json({ error: 'Email already exists.' });
    return;
  }
  const dept = db.departments.find((d) => d.id === parsed.data.departmentId);
  const userId = `usr-${Date.now()}`;
  const avatar = '/src/assets/images/avatar_faculty_professor_1797070540210.jpg';

  db.users.push({
    id: userId,
    name: parsed.data.name.trim(),
    email,
    passwordHash: bcrypt.hashSync('Campus360!2026', 10),
    role: 'faculty',
    phone: parsed.data.phone,
    avatarUrl: avatar,
    departmentId: parsed.data.departmentId,
    departmentName: dept?.name,
    status: 'active',
    createdAt: new Date().toISOString(),
  });

  const facultyMember = {
    id: `fac-${Date.now()}`,
    userId,
    name: parsed.data.name.trim(),
    email,
    phone: parsed.data.phone,
    avatarUrl: avatar,
    employeeId: parsed.data.employeeId.toUpperCase().trim(),
    departmentId: parsed.data.departmentId,
    designation: parsed.data.designation,
    qualification: parsed.data.qualification,
    assignedCourseIds: parsed.data.assignedCourseIds,
    officeHours: parsed.data.officeHours,
    joiningDate: parsed.data.joiningDate || new Date().toISOString().slice(0, 10),
    employmentStatus: 'active' as const,
    documents: [],
  };
  db.faculty.push(facultyMember);
  for (const cid of facultyMember.assignedCourseIds) {
    const crs = db.courses.find((c) => c.id === cid);
    if (crs) crs.instructorId = facultyMember.id;
  }
  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Added faculty ${facultyMember.employeeId}`, 'Faculty');
  res.status(201).json({ faculty: facultyMember });
});

router.put('/faculty/:id', requireAuth, requireRole('super_admin', 'university_admin'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const fac = db.faculty.find((f) => f.id === req.params.id);
  if (!fac) {
    res.status(404).json({ error: 'Faculty member not found.' });
    return;
  }
  const fields = ['name', 'phone', 'departmentId', 'designation', 'qualification', 'officeHours', 'employmentStatus', 'assignedCourseIds'] as const;
  for (const key of fields) {
    if (req.body?.[key] !== undefined) {
      (fac as unknown as Record<string, unknown>)[key] = req.body[key];
    }
  }
  if (Array.isArray(req.body?.assignedCourseIds)) {
    for (const cid of req.body.assignedCourseIds) {
      const crs = db.courses.find((c) => c.id === cid);
      if (crs) crs.instructorId = fac.id;
    }
  }
  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Updated faculty ${fac.employeeId}`, 'Faculty');
  res.json({ faculty: fac });
});

router.delete('/faculty/:id', requireAuth, requireRole('super_admin', 'university_admin'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const idx = db.faculty.findIndex((f) => f.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Faculty member not found.' });
    return;
  }
  const removed = db.faculty.splice(idx, 1)[0];
  db.users = db.users.filter((u) => u.id !== removed.userId);
  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Removed faculty ${removed.employeeId}`, 'Faculty');
  res.json({ ok: true });
});

// --- ACADEMIC SESSIONS & SETTINGS ---
router.get('/sessions', requireAuth, (_req, res) => {
  res.json({ sessions: getDb().academicSessions });
});

router.post('/sessions', requireAuth, requireRole('super_admin', 'university_admin'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { name, startDate, endDate, active } = req.body || {};
  if (!name || !startDate || !endDate) {
    res.status(400).json({ error: 'Session name, start date, and end date are required.' });
    return;
  }
  if (active) {
    for (const s of db.academicSessions) s.active = false;
  }
  const session = {
    id: `sess-${Date.now()}`,
    name: String(name),
    startDate: String(startDate),
    endDate: String(endDate),
    active: Boolean(active),
  };
  db.academicSessions.unshift(session);
  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Created academic session ${session.name}`, 'Settings');
  res.status(201).json({ session });
});

router.put('/sessions/:id/activate', requireAuth, requireRole('super_admin', 'university_admin'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const target = db.academicSessions.find((s) => s.id === req.params.id);
  if (!target) {
    res.status(404).json({ error: 'Session not found.' });
    return;
  }
  for (const s of db.academicSessions) s.active = s.id === target.id;
  db.settings.currentSemesterLabel = target.name;
  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Activated academic session ${target.name}`, 'Settings');
  res.json({ sessions: db.academicSessions });
});

router.get('/settings', requireAuth, (_req, res) => {
  res.json({ settings: getDb().settings });
});

router.put('/settings', requireAuth, requireRole('super_admin', 'university_admin'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const body = req.body || {};
  if (typeof body.universityName === 'string') db.settings.universityName = body.universityName;
  if (typeof body.tagline === 'string') db.settings.tagline = body.tagline;
  if (typeof body.address === 'string') db.settings.address = body.address;
  if (typeof body.contactEmail === 'string') db.settings.contactEmail = body.contactEmail;
  if (typeof body.minAttendancePercent === 'number') db.settings.minAttendancePercent = body.minAttendancePercent;
  if (typeof body.warningAttendancePercent === 'number') db.settings.warningAttendancePercent = body.warningAttendancePercent;
  if (typeof body.currentSemesterLabel === 'string') db.settings.currentSemesterLabel = body.currentSemesterLabel;
  if (Array.isArray(body.gradingScale)) {
    db.settings.gradingScale = body.gradingScale;
    // Recompute published grades using updated policy if requested
    if (body.recalculateResults) {
      for (const r of db.results) {
        const calc = calculateGradeFromScale(r.obtainedMarks, r.totalMarks, db.settings.gradingScale);
        r.grade = calc.grade;
        r.gradePoints = calc.gradePoints;
      }
    }
  }
  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, 'Updated university academic & grading policy settings', 'Settings');
  res.json({ settings: db.settings });
});

router.post('/settings/reset-demo', requireAuth, requireRole('super_admin'), (req: AuthenticatedRequest, res) => {
  resetDbToSeed();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, 'Reset demonstration dataset to baseline', 'Settings');
  res.json({ ok: true });
});

router.get('/activity-logs', requireAuth, requireRole('super_admin', 'university_admin'), (_req, res) => {
  res.json({ logs: getDb().activityLogs.slice(0, 100) });
});

export default router;
