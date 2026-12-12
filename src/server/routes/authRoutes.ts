import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { getDb, saveDb, logActivity } from '../db/store.ts';
import {
  type AuthenticatedRequest,
  clearAuthCookie,
  requireAuth,
  sanitizeUser,
  setAuthCookie,
  signAuthToken,
} from '../middleware/auth.ts';

const router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(4),
});

const registerSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(6).max(100),
  role: z.enum(['student', 'faculty', 'university_admin']).default('student'),
  phone: z.string().optional(),
  departmentId: z.string().optional(),
  degreeProgram: z.string().optional(),
});

router.post('/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please provide a valid email address and password.' });
    return;
  }

  const email = parsed.data.email.toLowerCase().trim();
  const db = getDb();
  const user = db.users.find((u) => u.email.toLowerCase() === email);
  if (!user || !user.passwordHash || !bcrypt.compareSync(parsed.data.password, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (user.status !== 'active') {
    res.status(403).json({ error: 'Your account is currently inactive. Contact the Registrar Office.' });
    return;
  }

  const token = signAuthToken(user);
  setAuthCookie(res, token);
  logActivity(user.id, user.name, user.role, 'Signed in to CAMPUS360', 'Authentication');

  res.json({
    token,
    user: sanitizeUser(user),
  });
});

router.post('/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data.' });
    return;
  }

  const db = getDb();
  const email = parsed.data.email.toLowerCase().trim();
  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    res.status(409).json({ error: 'An account with this email address already exists.' });
    return;
  }

  const dept = db.departments.find((d) => d.id === parsed.data.departmentId) || db.departments[0];
  const userId = `usr-${Date.now()}`;
  const passwordHash = bcrypt.hashSync(parsed.data.password, 10);
  const avatarByRole =
    parsed.data.role === 'faculty'
      ? '/src/assets/images/avatar_faculty_professor_1797070540210.jpg'
      : parsed.data.role === 'university_admin'
      ? '/src/assets/images/avatar_university_admin_1797070541079.jpg'
      : '/src/assets/images/avatar_university_student_1797070541588.jpg';

  const newUser = {
    id: userId,
    name: parsed.data.name.trim(),
    email,
    passwordHash,
    role: parsed.data.role,
    phone: parsed.data.phone || '',
    avatarUrl: avatarByRole,
    departmentId: dept?.id,
    departmentName: dept?.name,
    status: 'active' as const,
    isDemo: false,
    themePreference: 'light' as const,
    notificationPreferences: { academic: true, examinations: true, fees: true, announcements: true },
    createdAt: new Date().toISOString(),
  };

  db.users.push(newUser);

  if (parsed.data.role === 'student') {
    const activeSess = db.academicSessions.find((s) => s.active) || db.academicSessions[0];
    const regNum = `NU-2026-${dept?.code || 'GEN'}-${String(db.students.length + 101).padStart(4, '0')}`;
    db.students.push({
      id: `stu-${Date.now()}`,
      userId,
      name: newUser.name,
      email: newUser.email,
      phone: newUser.phone,
      avatarUrl: newUser.avatarUrl,
      registrationNumber: regNum,
      departmentId: dept?.id || 'dept-cs',
      degreeProgram: parsed.data.degreeProgram || dept?.degreePrograms[0] || 'BS Computer Science',
      semester: 1,
      sessionId: activeSess?.id || 'sess-2026-fall',
      enrollmentDate: new Date().toISOString().slice(0, 10),
      academicStatus: 'active',
      guardianName: 'Not specified',
      guardianPhone: '',
      guardianRelation: 'Guardian',
      address: '',
      isDemo: false,
    });
  } else if (parsed.data.role === 'faculty') {
    db.faculty.push({
      id: `fac-${Date.now()}`,
      userId,
      name: newUser.name,
      email: newUser.email,
      phone: newUser.phone,
      avatarUrl: newUser.avatarUrl,
      employeeId: `FAC-2026-${String(db.faculty.length + 40).padStart(3, '0')}`,
      departmentId: dept?.id || 'dept-cs',
      designation: 'Lecturer',
      qualification: 'M.S. / Ph.D.',
      assignedCourseIds: [],
      officeHours: 'By Appointment',
      joiningDate: new Date().toISOString().slice(0, 10),
      employmentStatus: 'active',
      documents: [],
      isDemo: false,
    });
  }

  saveDb();
  const token = signAuthToken(newUser);
  setAuthCookie(res, token);
  logActivity(newUser.id, newUser.name, newUser.role, 'Registered new account', 'Authentication');

  res.status(201).json({ token, user: sanitizeUser(newUser) });
});

router.post('/logout', (req: AuthenticatedRequest, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: sanitizeUser(req.authUser!) });
});

const resetTokens = new Map<string, { email: string; expiresAt: number }>();

router.post('/forgot-password', (req, res) => {
  const email = String(req.body?.email || '').toLowerCase().trim();
  if (!email) {
    res.status(400).json({ error: 'Email address is required.' });
    return;
  }
  const db = getDb();
  const user = db.users.find((u) => u.email.toLowerCase() === email);
  if (user) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    resetTokens.set(email, { email, expiresAt: Date.now() + 15 * 60 * 1000 });
    res.json({
      ok: true,
      message: 'Verification instructions have been prepared for your account.',
      demoResetCode: code,
    });
    return;
  }
  res.json({
    ok: true,
    message: 'If an account matches that email, reset instructions are available.',
  });
});

router.post('/reset-password', (req, res) => {
  const email = String(req.body?.email || '').toLowerCase().trim();
  const newPassword = String(req.body?.newPassword || '');
  if (!email || newPassword.length < 6) {
    res.status(400).json({ error: 'Valid email and password (min 6 characters) are required.' });
    return;
  }
  const db = getDb();
  const user = db.users.find((u) => u.email.toLowerCase() === email);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  if (!resetTokens.has(email)) {
    res.status(400).json({ error: 'Please request a password reset first.' });
    return;
  }
  user.passwordHash = bcrypt.hashSync(newPassword, 10);
  resetTokens.delete(email);
  saveDb();
  logActivity(user.id, user.name, user.role, 'Completed password reset', 'Authentication');
  res.json({ ok: true, message: 'Password updated successfully. You may now sign in.' });
});

router.put('/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const user = db.users.find((u) => u.id === req.authUser!.id);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  const { name, phone, avatarUrl, themePreference, notificationPreferences } = req.body || {};
  if (typeof name === 'string' && name.trim().length >= 2) user.name = name.trim();
  if (typeof phone === 'string') user.phone = phone.trim();
  if (typeof avatarUrl === 'string' && (avatarUrl.startsWith('/') || avatarUrl.startsWith('http'))) {
    user.avatarUrl = avatarUrl;
  }
  if (themePreference === 'light' || themePreference === 'dark') {
    user.themePreference = themePreference;
  }
  if (notificationPreferences && typeof notificationPreferences === 'object') {
    user.notificationPreferences = {
      academic: Boolean(notificationPreferences.academic),
      examinations: Boolean(notificationPreferences.examinations),
      fees: Boolean(notificationPreferences.fees),
      announcements: Boolean(notificationPreferences.announcements),
    };
  }

  // Sync name/phone/avatar to linked student or faculty profile
  const student = db.students.find((s) => s.userId === user.id);
  if (student) {
    student.name = user.name;
    student.phone = user.phone;
    student.avatarUrl = user.avatarUrl;
  }
  const faculty = db.faculty.find((f) => f.userId === user.id);
  if (faculty) {
    faculty.name = user.name;
    faculty.phone = user.phone;
    faculty.avatarUrl = user.avatarUrl;
  }

  saveDb();
  logActivity(user.id, user.name, user.role, 'Updated personal profile settings', 'Profile');
  res.json({ user: sanitizeUser(user) });
});

router.put('/password', requireAuth, (req: AuthenticatedRequest, res) => {
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = String(req.body?.newPassword || '');
  if (newPassword.length < 6) {
    res.status(400).json({ error: 'New password must be at least 6 characters.' });
    return;
  }
  const db = getDb();
  const user = db.users.find((u) => u.id === req.authUser!.id);
  if (!user || !user.passwordHash || !bcrypt.compareSync(currentPassword, user.passwordHash)) {
    res.status(400).json({ error: 'Current password is incorrect.' });
    return;
  }
  user.passwordHash = bcrypt.hashSync(newPassword, 10);
  saveDb();
  logActivity(user.id, user.name, user.role, 'Changed account password', 'Security');
  res.json({ ok: true, message: 'Password changed successfully.' });
});

export default router;
