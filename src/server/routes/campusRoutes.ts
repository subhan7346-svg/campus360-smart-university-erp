import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { createNotification, getDb, logActivity, saveDb } from '../db/store.ts';
import { type AuthenticatedRequest, requireAuth, requireRole } from '../middleware/auth.ts';

const router = Router();

// --- SECURE FILE UPLOADS ---
const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.docx', '.doc', '.txt', '.png', '.jpg', '.jpeg', '.csv', '.zip']);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeBase = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48);
    cb(null, `${Date.now()}_${safeBase}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      cb(new Error('Unsupported file type. Allowed: PDF, DOCX, TXT, PNG, JPG, CSV, ZIP.'));
      return;
    }
    cb(null, true);
  },
});

router.post('/uploads', requireAuth, (req: AuthenticatedRequest, res) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      res.status(400).json({ error: (err as Error).message || 'File upload failed.' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'No file provided.' });
      return;
    }
    res.status(201).json({
      file: {
        name: req.file.originalname,
        url: `/api/uploads/${encodeURIComponent(req.file.filename)}`,
        size: req.file.size,
      },
    });
  });
});

router.get('/uploads/:filename', requireAuth, (req, res) => {
  const safeName = path.basename(req.params.filename);
  const resolved = path.resolve(UPLOAD_DIR, safeName);
  if (!resolved.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'File not found.' });
    return;
  }
  res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
  res.sendFile(resolved);
});

// --- FEES & FINANCIAL RECORDS (SIMULATED RECORD MANAGEMENT ONLY) ---
router.get('/fees', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  let list = db.feeRecords;
  if (req.authUser!.role === 'student') {
    const stu = db.students.find((s) => s.userId === req.authUser!.id);
    list = stu ? list.filter((f) => f.studentId === stu.id) : [];
  } else if (req.authUser!.role === 'faculty') {
    res.status(403).json({ error: 'Faculty members cannot access student financial records.' });
    return;
  }
  const enriched = list.map((f) => {
    const stu = db.students.find((s) => s.id === f.studentId);
    return {
      ...f,
      studentName: stu?.name || '',
      registrationNumber: stu?.registrationNumber || '',
      departmentId: stu?.departmentId || '',
    };
  });
  res.json({ fees: enriched });
});

router.post('/fees', requireAuth, requireRole('super_admin', 'university_admin'), (req: AuthenticatedRequest, res) => {
  const { studentId, feeType, semester, totalAmount, concessionAmount, concessionReason, dueDate } = req.body || {};
  if (!studentId || !feeType || !totalAmount || !dueDate) {
    res.status(400).json({ error: 'Student, fee type, amount, and due date are required.' });
    return;
  }
  const db = getDb();
  const total = Math.max(0, Number(totalAmount));
  const concession = Math.max(0, Math.min(total, Number(concessionAmount) || 0));
  const balance = total - concession;

  const fee = {
    id: `fee-${Date.now()}`,
    challanNumber: `CH-2026-${String(db.feeRecords.length + 5020)}`,
    studentId,
    feeType,
    semester: Number(semester) || 5,
    totalAmount: total,
    concessionAmount: concession,
    concessionReason: concessionReason ? String(concessionReason) : undefined,
    paidAmount: 0,
    remainingBalance: balance,
    dueDate: String(dueDate),
    paymentStatus: (balance === 0 ? 'paid' : 'pending') as 'paid' | 'pending',
    paymentHistory: [],
    createdAt: new Date().toISOString().slice(0, 10),
  };
  db.feeRecords.unshift(fee);
  saveDb();

  const stu = db.students.find((s) => s.id === studentId);
  if (stu) {
    createNotification(
      stu.userId,
      `New Fee Challan Generated: ${fee.challanNumber}`,
      `${fee.feeType} challan for $${balance.toLocaleString()} is due by ${fee.dueDate}.`,
      'fee'
    );
  }
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Generated fee challan ${fee.challanNumber}`, 'Finance');
  res.status(201).json({ fee });
});

router.post('/fees/:id/record-payment', requireAuth, requireRole('super_admin', 'university_admin'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const fee = db.feeRecords.find((f) => f.id === req.params.id);
  if (!fee) {
    res.status(404).json({ error: 'Fee record not found.' });
    return;
  }
  const amount = Math.max(0, Number(req.body?.amount) || 0);
  if (amount <= 0 || amount > fee.remainingBalance) {
    res.status(400).json({ error: 'Payment amount must be positive and not exceed remaining balance.' });
    return;
  }
  fee.paidAmount += amount;
  fee.remainingBalance = Math.max(0, fee.totalAmount - fee.concessionAmount - fee.paidAmount);
  fee.paymentStatus = fee.remainingBalance === 0 ? 'paid' : 'partially_paid';
  fee.paymentHistory.push({
    id: `pay-${Date.now()}`,
    amount,
    method: String(req.body?.method || 'University Bursar Ledger Entry (Simulated)'),
    reference: String(req.body?.reference || `REC-${Date.now().toString().slice(-6)}`),
    paidAt: new Date().toISOString(),
    recordedBy: req.authUser!.name,
  });
  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Recorded payment of $${amount} on ${fee.challanNumber}`, 'Finance');
  res.json({ fee });
});

router.put('/fees/:id/concession', requireAuth, requireRole('super_admin', 'university_admin'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const fee = db.feeRecords.find((f) => f.id === req.params.id);
  if (!fee) {
    res.status(404).json({ error: 'Fee record not found.' });
    return;
  }
  const concession = Math.max(0, Math.min(fee.totalAmount - fee.paidAmount, Number(req.body?.concessionAmount) || 0));
  fee.concessionAmount = concession;
  fee.concessionReason = String(req.body?.concessionReason || 'Institutional Scholarship');
  fee.remainingBalance = Math.max(0, fee.totalAmount - fee.concessionAmount - fee.paidAmount);
  fee.paymentStatus = fee.remainingBalance === 0 ? 'paid' : fee.paidAmount > 0 ? 'partially_paid' : 'pending';
  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Applied $${concession} concession to ${fee.challanNumber}`, 'Finance');
  res.json({ fee });
});

// --- LIBRARY ---
router.get('/library/books', requireAuth, (_req, res) => {
  res.json({ books: getDb().libraryBooks });
});

router.post('/library/books', requireAuth, requireRole('super_admin', 'university_admin'), (req: AuthenticatedRequest, res) => {
  const { title, author, isbn, publisher, category, publicationYear, totalCopies, shelfLocation } = req.body || {};
  if (!title || !author || !isbn) {
    res.status(400).json({ error: 'Book title, author, and ISBN are required.' });
    return;
  }
  const db = getDb();
  const copies = Math.max(1, Number(totalCopies) || 1);
  const book = {
    id: `bk-${Date.now()}`,
    title: String(title).trim(),
    author: String(author).trim(),
    isbn: String(isbn).trim(),
    publisher: String(publisher || ''),
    category: String(category || 'General'),
    publicationYear: Number(publicationYear) || 2024,
    totalCopies: copies,
    availableCopies: copies,
    shelfLocation: String(shelfLocation || 'GEN-01'),
  };
  db.libraryBooks.unshift(book);
  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Added library book "${book.title}"`, 'Library');
  res.status(201).json({ book });
});

router.put('/library/books/:id', requireAuth, requireRole('super_admin', 'university_admin'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const book = db.libraryBooks.find((b) => b.id === req.params.id);
  if (!book) {
    res.status(404).json({ error: 'Book not found.' });
    return;
  }
  const fields = ['title', 'author', 'isbn', 'publisher', 'category', 'publicationYear', 'totalCopies', 'availableCopies', 'shelfLocation'] as const;
  for (const f of fields) {
    if (req.body?.[f] !== undefined) (book as unknown as Record<string, unknown>)[f] = req.body[f];
  }
  saveDb();
  res.json({ book });
});

router.delete('/library/books/:id', requireAuth, requireRole('super_admin', 'university_admin'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const idx = db.libraryBooks.findIndex((b) => b.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Book not found.' });
    return;
  }
  db.libraryBooks.splice(idx, 1);
  saveDb();
  res.json({ ok: true });
});

router.get('/library/transactions', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  let txs = db.bookTransactions;
  if (req.authUser!.role === 'student') {
    const stu = db.students.find((s) => s.userId === req.authUser!.id);
    txs = stu ? txs.filter((t) => t.studentId === stu.id) : [];
  }
  const enriched = txs.map((t) => {
    const bk = db.libraryBooks.find((b) => b.id === t.bookId);
    const stu = db.students.find((s) => s.id === t.studentId);
    return {
      ...t,
      bookTitle: bk?.title || 'Book',
      bookAuthor: bk?.author || '',
      studentName: stu?.name || '',
      registrationNumber: stu?.registrationNumber || '',
    };
  });
  res.json({ transactions: enriched });
});

router.post('/library/transactions', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { bookId, action, studentId } = req.body || {};
  const book = db.libraryBooks.find((b) => b.id === bookId);
  if (!book) {
    res.status(404).json({ error: 'Book not found.' });
    return;
  }

  let targetStudentId = studentId;
  if (req.authUser!.role === 'student') {
    const stu = db.students.find((s) => s.userId === req.authUser!.id);
    if (!stu) {
      res.status(404).json({ error: 'Student profile not found.' });
      return;
    }
    targetStudentId = stu.id;
  }

  if (action === 'reserve') {
    if (book.availableCopies <= 0) {
      res.status(409).json({ error: 'No copies currently available to reserve.' });
      return;
    }
    const tx = {
      id: `btx-${Date.now()}`,
      studentId: targetStudentId,
      bookId: book.id,
      issueDate: new Date().toISOString().slice(0, 10),
      dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
      status: 'reserved' as const,
    };
    db.bookTransactions.unshift(tx);
    saveDb();
    res.status(201).json({ transaction: tx });
    return;
  }

  // Issuing requires admin
  if (!['super_admin', 'university_admin'].includes(req.authUser!.role)) {
    res.status(403).json({ error: 'Only library administrators can issue physical copies.' });
    return;
  }
  if (book.availableCopies <= 0) {
    res.status(409).json({ error: 'All copies of this title are currently checked out.' });
    return;
  }
  book.availableCopies -= 1;
  const tx = {
    id: `btx-${Date.now()}`,
    studentId: targetStudentId,
    bookId: book.id,
    issueDate: new Date().toISOString().slice(0, 10),
    dueDate: new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10),
    status: 'borrowed' as const,
  };
  db.bookTransactions.unshift(tx);
  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Issued "${book.title}"`, 'Library');
  res.status(201).json({ transaction: tx });
});

router.put('/library/transactions/:id/return', requireAuth, requireRole('super_admin', 'university_admin'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const tx = db.bookTransactions.find((t) => t.id === req.params.id);
  if (!tx) {
    res.status(404).json({ error: 'Transaction not found.' });
    return;
  }
  if (tx.status === 'returned') {
    res.json({ transaction: tx });
    return;
  }
  if (tx.status === 'borrowed' || tx.status === 'overdue') {
    const book = db.libraryBooks.find((b) => b.id === tx.bookId);
    if (book && book.availableCopies < book.totalCopies) book.availableCopies += 1;
  }
  tx.status = 'returned';
  tx.returnDate = new Date().toISOString().slice(0, 10);
  saveDb();
  res.json({ transaction: tx });
});

router.put('/library/transactions/:id/approve', requireAuth, requireRole('super_admin', 'university_admin'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const tx = db.bookTransactions.find((t) => t.id === req.params.id);
  if (!tx) {
    res.status(404).json({ error: 'Transaction not found.' });
    return;
  }
  const book = db.libraryBooks.find((b) => b.id === tx.bookId);
  if (!book || book.availableCopies <= 0) {
    res.status(409).json({ error: 'No copies available to fulfill reservation.' });
    return;
  }
  book.availableCopies -= 1;
  tx.status = 'borrowed';
  tx.issueDate = new Date().toISOString().slice(0, 10);
  tx.dueDate = new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10);
  saveDb();
  res.json({ transaction: tx });
});

// --- ANNOUNCEMENTS & NOTIFICATIONS ---
router.get('/announcements', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const user = req.authUser!;
  let list = db.announcements;
  if (user.role === 'student') {
    list = list.filter((a) => a.audience === 'all' || a.audience === 'students' || (a.audience === 'department' && a.departmentId === user.departmentId));
  } else if (user.role === 'faculty') {
    list = list.filter((a) => a.audience === 'all' || a.audience === 'faculty' || (a.audience === 'department' && a.departmentId === user.departmentId));
  }
  res.json({ announcements: list });
});

router.post('/announcements', requireAuth, requireRole('super_admin', 'university_admin', 'faculty'), (req: AuthenticatedRequest, res) => {
  const { title, description, audience, departmentId, priority } = req.body || {};
  if (!title || !description) {
    res.status(400).json({ error: 'Title and description are required.' });
    return;
  }
  const db = getDb();
  const announcement = {
    id: `ann-${Date.now()}`,
    title: String(title).trim(),
    description: String(description).trim(),
    audience: audience || 'all',
    departmentId: departmentId || undefined,
    priority: priority || 'normal',
    createdBy: req.authUser!.id,
    createdByName: req.authUser!.name,
    date: new Date().toISOString(),
  };
  db.announcements.unshift(announcement);

  // Fan out in-app notifications
  for (const u of db.users) {
    if (u.id === req.authUser!.id) continue;
    if (
      announcement.audience === 'all' ||
      (announcement.audience === 'students' && u.role === 'student') ||
      (announcement.audience === 'faculty' && u.role === 'faculty') ||
      (announcement.audience === 'department' && u.departmentId === announcement.departmentId)
    ) {
      createNotification(u.id, announcement.title, announcement.description.slice(0, 120), 'announcement');
    }
  }

  saveDb();
  logActivity(req.authUser!.id, req.authUser!.name, req.authUser!.role, `Published announcement "${announcement.title}"`, 'Communications');
  res.status(201).json({ announcement });
});

router.delete('/announcements/:id', requireAuth, requireRole('super_admin', 'university_admin'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const idx = db.announcements.findIndex((a) => a.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Announcement not found.' });
    return;
  }
  db.announcements.splice(idx, 1);
  saveDb();
  res.json({ ok: true });
});

router.get('/notifications', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const list = db.notifications
    .filter((n) => n.userId === req.authUser!.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  res.json({ notifications: list });
});

router.put('/notifications/read-all', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  for (const n of db.notifications) {
    if (n.userId === req.authUser!.id) n.read = true;
  }
  saveDb();
  res.json({ ok: true });
});

router.put('/notifications/:id/read', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const item = db.notifications.find((n) => n.id === req.params.id && n.userId === req.authUser!.id);
  if (!item) {
    res.status(404).json({ error: 'Notification not found.' });
    return;
  }
  item.read = true;
  saveDb();
  res.json({ notification: item });
});

router.delete('/notifications/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  db.notifications = db.notifications.filter((n) => !(n.id === req.params.id && n.userId === req.authUser!.id));
  saveDb();
  res.json({ ok: true });
});

// --- DASHBOARD AGGREGATION ---
router.get('/dashboard', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const user = req.authUser!;
  const departmentFilter = typeof req.query.departmentId === 'string' && req.query.departmentId !== 'all' ? req.query.departmentId : undefined;
  const semesterFilter = req.query.semester && req.query.semester !== 'all' ? Number(req.query.semester) : undefined;

  const filteredStudents = db.students.filter((s) => {
    if (departmentFilter && s.departmentId !== departmentFilter) return false;
    if (semesterFilter && s.semester !== semesterFilter) return false;
    return true;
  });

  const deptDistribution = db.departments.map((d) => ({
    name: d.code,
    fullName: d.name,
    students: db.students.filter((s) => s.departmentId === d.id).length,
    courses: db.courses.filter((c) => c.departmentId === d.id).length,
    faculty: db.faculty.filter((f) => f.departmentId === d.id).length,
  }));

  // Monthly attendance series derived from recorded dates
  const dateMap = new Map<string, { present: number; total: number }>();
  for (const a of db.attendance) {
    const label = a.date.slice(5); // MM-DD
    const cur = dateMap.get(label) || { present: 0, total: 0 };
    cur.total += 1;
    if (a.status === 'present' || a.status === 'late') cur.present += 1;
    dateMap.set(label, cur);
  }
  const attendanceTrend = Array.from(dateMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, val]) => ({
      date,
      rate: val.total > 0 ? Math.round((val.present / val.total) * 100) : 100,
    }));

  const totalFeesExpected = db.feeRecords.reduce((sum, f) => sum + (f.totalAmount - f.concessionAmount), 0);
  const totalFeesCollected = db.feeRecords.reduce((sum, f) => sum + f.paidAmount, 0);
  const totalFeesPending = db.feeRecords.reduce((sum, f) => sum + f.remainingBalance, 0);

  const feeBreakdown = [
    { status: 'Paid', amount: db.feeRecords.filter((f) => f.paymentStatus === 'paid').reduce((s, f) => s + f.paidAmount, 0) },
    { status: 'Partially Paid', amount: db.feeRecords.filter((f) => f.paymentStatus === 'partially_paid').reduce((s, f) => s + f.paidAmount, 0) },
    { status: 'Pending', amount: db.feeRecords.filter((f) => f.paymentStatus === 'pending').reduce((s, f) => s + f.remainingBalance, 0) },
    { status: 'Overdue', amount: db.feeRecords.filter((f) => f.paymentStatus === 'overdue').reduce((s, f) => s + f.remainingBalance, 0) },
  ];

  const allAttPresent = db.attendance.filter((a) => a.status === 'present' || a.status === 'late').length;
  const avgAttendance = db.attendance.length > 0 ? Math.round((allAttPresent / db.attendance.length) * 100) : 100;

  // Student-specific payload
  let studentOverview = null;
  if (user.role === 'student') {
    const stu = db.students.find((s) => s.userId === user.id);
    if (stu) {
      const stuEnrolls = db.enrollments.filter((e) => e.studentId === stu.id);
      const stuCourseIds = new Set(stuEnrolls.map((e) => e.courseId));
      const stuResults = db.results.filter((r) => r.studentId === stu.id && r.published);
      let wPts = 0;
      let credits = 0;
      for (const r of stuResults) {
        const crs = db.courses.find((c) => c.id === r.courseId);
        const ch = crs?.creditHours || 3;
        wPts += r.gradePoints * ch;
        credits += ch;
      }
      const cgpa = credits > 0 ? Math.round((wPts / credits) * 100) / 100 : 0;
      const stuAtt = db.attendance.filter((a) => a.studentId === stu.id);
      const stuAttPresent = stuAtt.filter((a) => a.status === 'present' || a.status === 'late').length;
      const stuAttPct = stuAtt.length > 0 ? Math.round((stuAttPresent / stuAtt.length) * 100) : 100;
      const stuFees = db.feeRecords.filter((f) => f.studentId === stu.id);
      const feeBalance = stuFees.reduce((s, f) => s + f.remainingBalance, 0);
      const stuAssignments = db.assignments.filter((a) => stuCourseIds.has(a.courseId));
      const pendingAssignments = stuAssignments.filter(
        (a) => !db.submissions.some((sub) => sub.assignmentId === a.id && sub.studentId === stu.id)
      );

      studentOverview = {
        student: stu,
        department: db.departments.find((d) => d.id === stu.departmentId),
        cgpa,
        attendancePercent: stuAttPct,
        enrolledCoursesCount: stuEnrolls.length,
        pendingAssignments,
        upcomingClasses: db.timetables.filter((t) => stuCourseIds.has(t.courseId)).map((t) => ({
          ...t,
          courseCode: db.courses.find((c) => c.id === t.courseId)?.code || '',
          courseTitle: db.courses.find((c) => c.id === t.courseId)?.title || '',
        })),
        upcomingExams: db.examinations.filter((e) => stuCourseIds.has(e.courseId)).map((e) => ({
          ...e,
          courseCode: db.courses.find((c) => c.id === e.courseId)?.code || '',
        })),
        feeBalance,
        resultsChart: stuResults.map((r) => ({
          course: db.courses.find((c) => c.id === r.courseId)?.code || r.courseId,
          marks: r.obtainedMarks,
          gradePoints: r.gradePoints,
        })),
      };
    }
  }

  // Faculty-specific payload
  let facultyOverview = null;
  if (user.role === 'faculty') {
    const fac = db.faculty.find((f) => f.userId === user.id);
    if (fac) {
      const assignedCourses = db.courses.filter((c) => fac.assignedCourseIds.includes(c.id) || c.instructorId === fac.id);
      const courseIds = new Set(assignedCourses.map((c) => c.id));
      const enrolledStuIds = new Set(db.enrollments.filter((e) => courseIds.has(e.courseId)).map((e) => e.studentId));
      const pendingReviews = db.submissions.filter((s) => courseIds.has(s.courseId) && s.status !== 'graded');
      const facTimetable = db.timetables.filter((t) => t.facultyId === fac.id).map((t) => ({
        ...t,
        courseCode: db.courses.find((c) => c.id === t.courseId)?.code || '',
        courseTitle: db.courses.find((c) => c.id === t.courseId)?.title || '',
      }));

      facultyOverview = {
        faculty: fac,
        department: db.departments.find((d) => d.id === fac.departmentId),
        assignedCourses,
        totalStudents: enrolledStuIds.size,
        pendingReviewsCount: pendingReviews.length,
        todaySchedule: facTimetable,
        coursePerformance: assignedCourses.map((c) => {
          const crsResults = db.results.filter((r) => r.courseId === c.id);
          const avgScore = crsResults.length > 0 ? Math.round(crsResults.reduce((s, r) => s + r.obtainedMarks, 0) / crsResults.length) : 0;
          const crsAtt = db.attendance.filter((a) => a.courseId === c.id);
          const crsAttPct = crsAtt.length > 0 ? Math.round((crsAtt.filter((a) => a.status !== 'absent').length / crsAtt.length) * 100) : 100;
          return {
            courseCode: c.code,
            avgScore,
            attendanceRate: crsAttPct,
            enrolled: db.enrollments.filter((e) => e.courseId === c.id).length,
          };
        }),
      };
    }
  }

  res.json({
    stats: {
      totalStudents: filteredStudents.length,
      totalFaculty: db.faculty.length,
      totalDepartments: db.departments.length,
      totalCourses: db.courses.length,
      totalEnrollments: db.enrollments.length,
      activeSession: db.academicSessions.find((s) => s.active)?.name || db.settings.currentSemesterLabel,
      avgAttendance,
      totalFeesExpected,
      totalFeesCollected,
      totalFeesPending,
      totalLibraryBooks: db.libraryBooks.reduce((s, b) => s + b.totalCopies, 0),
      totalUsers: db.users.length,
    },
    deptDistribution,
    attendanceTrend,
    feeBreakdown,
    recentStudents: filteredStudents.slice(0, 5),
    recentAnnouncements: db.announcements.slice(0, 4),
    recentLogs: db.activityLogs.slice(0, 8),
    studentOverview,
    facultyOverview,
  });
});

// --- REPORTS CENTER ---
router.get('/reports', requireAuth, requireRole('super_admin', 'university_admin', 'faculty'), (req, res) => {
  const db = getDb();
  const departmentId = typeof req.query.departmentId === 'string' && req.query.departmentId !== 'all' ? req.query.departmentId : undefined;
  const semester = req.query.semester && req.query.semester !== 'all' ? Number(req.query.semester) : undefined;

  const students = db.students.filter((s) => (!departmentId || s.departmentId === departmentId) && (!semester || s.semester === semester));
  const studentIds = new Set(students.map((s) => s.id));
  const courses = db.courses.filter((c) => (!departmentId || c.departmentId === departmentId) && (!semester || c.semester === semester));

  res.json({
    generatedAt: new Date().toISOString(),
    enrollmentReport: students.map((s) => ({
      registrationNumber: s.registrationNumber,
      name: s.name,
      department: db.departments.find((d) => d.id === s.departmentId)?.code || '',
      program: s.degreeProgram,
      semester: s.semester,
      status: s.academicStatus,
      enrollmentDate: s.enrollmentDate,
    })),
    departmentReport: db.departments.map((d) => ({
      code: d.code,
      name: d.name,
      head: d.headOfDepartmentName || 'Unassigned',
      students: db.students.filter((s) => s.departmentId === d.id).length,
      faculty: db.faculty.filter((f) => f.departmentId === d.id).length,
      courses: db.courses.filter((c) => c.departmentId === d.id).length,
    })),
    facultyReport: db.faculty.map((f) => ({
      employeeId: f.employeeId,
      name: f.name,
      department: db.departments.find((d) => d.id === f.departmentId)?.code || '',
      designation: f.designation,
      coursesCount: f.assignedCourseIds.length,
      status: f.employmentStatus,
    })),
    attendanceReport: courses.map((c) => {
      const recs = db.attendance.filter((a) => a.courseId === c.id && (!departmentId || studentIds.has(a.studentId)));
      const present = recs.filter((a) => a.status !== 'absent').length;
      return {
        courseCode: c.code,
        courseTitle: c.title,
        totalClassesRecorded: recs.length,
        presentCount: present,
        absentCount: recs.length - present,
        attendanceRate: recs.length > 0 ? Math.round((present / recs.length) * 100) : 100,
      };
    }),
    performanceReport: db.results
      .filter((r) => studentIds.has(r.studentId))
      .map((r) => ({
        registrationNumber: db.students.find((s) => s.id === r.studentId)?.registrationNumber || '',
        studentName: db.students.find((s) => s.id === r.studentId)?.name || '',
        courseCode: db.courses.find((c) => c.id === r.courseId)?.code || '',
        marks: `${r.obtainedMarks}/${r.totalMarks}`,
        grade: r.grade,
        gradePoints: r.gradePoints,
        semester: r.semester,
      })),
    feeReport: db.feeRecords
      .filter((f) => studentIds.has(f.studentId))
      .map((f) => ({
        challanNumber: f.challanNumber,
        studentName: db.students.find((s) => s.id === f.studentId)?.name || '',
        feeType: f.feeType,
        total: f.totalAmount - f.concessionAmount,
        paid: f.paidAmount,
        balance: f.remainingBalance,
        status: f.paymentStatus,
      })),
    libraryReport: db.libraryBooks.map((b) => ({
      isbn: b.isbn,
      title: b.title,
      category: b.category,
      totalCopies: b.totalCopies,
      availableCopies: b.availableCopies,
      checkedOut: b.totalCopies - b.availableCopies,
    })),
  });
});

export default router;
