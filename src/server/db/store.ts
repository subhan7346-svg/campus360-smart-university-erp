import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import type {
  AcademicSession,
  ActivityLog,
  AIConversation,
  Announcement,
  Assignment,
  AttendanceRecord,
  BookTransaction,
  Course,
  Department,
  Enrollment,
  Examination,
  Faculty,
  FeeRecord,
  GradingScaleRule,
  LibraryBook,
  NotificationItem,
  Result,
  Student,
  Submission,
  TimetableSlot,
  UniversitySettings,
  User,
  UserRole,
} from '../../types/campus.ts';

export interface CampusDatabase {
  users: User[];
  students: Student[];
  faculty: Faculty[];
  departments: Department[];
  courses: Course[];
  enrollments: Enrollment[];
  attendance: AttendanceRecord[];
  timetables: TimetableSlot[];
  assignments: Assignment[];
  submissions: Submission[];
  examinations: Examination[];
  results: Result[];
  feeRecords: FeeRecord[];
  libraryBooks: LibraryBook[];
  bookTransactions: BookTransaction[];
  announcements: Announcement[];
  notifications: NotificationItem[];
  aiConversations: AIConversation[];
  academicSessions: AcademicSession[];
  activityLogs: ActivityLog[];
  settings: UniversitySettings;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'campus360.json');

let dbState: CampusDatabase | null = null;
let mongoConnected = false;

export async function connectOptionalMongoDB(): Promise<boolean> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    return false;
  }
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 4000 });
    mongoConnected = true;
    console.log('[CAMPUS360] Connected to MongoDB via Mongoose');
    return true;
  } catch (err) {
    console.warn('[CAMPUS360] MongoDB connection unavailable, continuing with persistent local database:', (err as Error).message);
    return false;
  }
}

export function isMongoConnected(): boolean {
  return mongoConnected;
}

function createInitialSeedData(): CampusDatabase {
  const demoPassHash = bcrypt.hashSync('Campus360!2026', 10);
  const adminAvatar = '/src/assets/images/avatar_university_admin_1797070541079.jpg';
  const facultyAvatar = '/src/assets/images/avatar_faculty_professor_1797070540210.jpg';
  const studentAvatar = '/src/assets/images/avatar_university_student_1797070541588.jpg';

  const settings: UniversitySettings = {
    universityName: 'Northbridge University of Technology & Sciences',
    tagline: 'One Campus. Every Connection. Smarter Education.',
    address: '450 Innovation Way, Cambridge, MA 02139',
    contactEmail: 'registrar@northbridge.edu',
    logoText: 'CAMPUS360',
    minAttendancePercent: 75,
    warningAttendancePercent: 80,
    currentSemesterLabel: 'Fall 2026',
    gradingScale: [
      { minPercent: 90, grade: 'A+', points: 4.0 },
      { minPercent: 85, grade: 'A', points: 4.0 },
      { minPercent: 80, grade: 'A-', points: 3.7 },
      { minPercent: 75, grade: 'B+', points: 3.3 },
      { minPercent: 70, grade: 'B', points: 3.0 },
      { minPercent: 65, grade: 'B-', points: 2.7 },
      { minPercent: 60, grade: 'C+', points: 2.3 },
      { minPercent: 55, grade: 'C', points: 2.0 },
      { minPercent: 50, grade: 'D', points: 1.0 },
      { minPercent: 0, grade: 'F', points: 0.0 },
    ],
  };

  const academicSessions: AcademicSession[] = [
    { id: 'sess-2026-fall', name: 'Fall 2026', startDate: '2026-09-01', endDate: '2026-12-22', active: true },
    { id: 'sess-2026-spring', name: 'Spring 2026', startDate: '2026-01-15', endDate: '2026-05-20', active: false },
    { id: 'sess-2025-fall', name: 'Fall 2025', startDate: '2025-09-01', endDate: '2025-12-20', active: false },
  ];

  const departments: Department[] = [
    {
      id: 'dept-cs',
      name: 'Computer Science & Engineering',
      code: 'CSE',
      headOfDepartmentId: 'fac-1',
      headOfDepartmentName: 'Dr. Elena Rostova',
      degreePrograms: ['BS Computer Science', 'BS Software Engineering', 'MS Distributed Systems'],
      description: 'Advancing software architecture, distributed computing, algorithms, and human-centered systems.',
      establishedYear: 1998,
    },
    {
      id: 'dept-ds',
      name: 'Data Science & Artificial Intelligence',
      code: 'DSAI',
      headOfDepartmentId: 'fac-2',
      headOfDepartmentName: 'Dr. Marcus Vance',
      degreePrograms: ['BS Data Science', 'BS Artificial Intelligence', 'MS Machine Learning'],
      description: 'Statistical learning, neural architectures, ethical AI, and large-scale analytics.',
      establishedYear: 2018,
    },
    {
      id: 'dept-ee',
      name: 'Electrical & Autonomous Systems',
      code: 'EAS',
      headOfDepartmentId: 'fac-3',
      headOfDepartmentName: 'Dr. Aris Thorne',
      degreePrograms: ['BS Electrical Engineering', 'BS Robotics & Control'],
      description: 'Embedded systems, microelectronics, smart grids, and autonomous control systems.',
      establishedYear: 1994,
    },
    {
      id: 'dept-ba',
      name: 'Technology Management & Finance',
      code: 'TMF',
      headOfDepartmentId: 'fac-4',
      headOfDepartmentName: 'Prof. Claire Sterling',
      degreePrograms: ['BBA Technology Management', 'BS Quantitative Finance'],
      description: 'Bridging computational analytics, corporate finance, and global venture leadership.',
      establishedYear: 2005,
    },
  ];

  const users: User[] = [
    {
      id: 'usr-super-1',
      name: 'Dr. Evelyn Mercer',
      email: 'superadmin@campus360.edu',
      passwordHash: demoPassHash,
      role: 'super_admin',
      phone: '+1 (617) 555-0101',
      avatarUrl: adminAvatar,
      departmentId: 'dept-cs',
      departmentName: 'University Executive Office',
      status: 'active',
      isDemo: true,
      themePreference: 'light',
      notificationPreferences: { academic: true, examinations: true, fees: true, announcements: true },
      createdAt: '2025-08-10T09:00:00Z',
    },
    {
      id: 'usr-admin-1',
      name: 'Hannah Lindqvist',
      email: 'admin@campus360.edu',
      passwordHash: demoPassHash,
      role: 'university_admin',
      phone: '+1 (617) 555-0102',
      avatarUrl: adminAvatar,
      departmentId: 'dept-cs',
      departmentName: 'Office of the Registrar',
      status: 'active',
      isDemo: true,
      themePreference: 'light',
      notificationPreferences: { academic: true, examinations: true, fees: true, announcements: true },
      createdAt: '2025-08-15T09:00:00Z',
    },
    {
      id: 'usr-fac-1',
      name: 'Dr. Elena Rostova',
      email: 'faculty@campus360.edu',
      passwordHash: demoPassHash,
      role: 'faculty',
      phone: '+1 (617) 555-0140',
      avatarUrl: facultyAvatar,
      departmentId: 'dept-cs',
      departmentName: 'Computer Science & Engineering',
      status: 'active',
      isDemo: true,
      themePreference: 'light',
      notificationPreferences: { academic: true, examinations: true, fees: false, announcements: true },
      createdAt: '2025-09-01T09:00:00Z',
    },
    {
      id: 'usr-fac-2',
      name: 'Dr. Marcus Vance',
      email: 'mvance@campus360.edu',
      passwordHash: demoPassHash,
      role: 'faculty',
      phone: '+1 (617) 555-0141',
      avatarUrl: facultyAvatar,
      departmentId: 'dept-ds',
      departmentName: 'Data Science & Artificial Intelligence',
      status: 'active',
      isDemo: true,
      themePreference: 'light',
      createdAt: '2025-09-01T09:00:00Z',
    },
    {
      id: 'usr-fac-3',
      name: 'Dr. Aris Thorne',
      email: 'athorne@campus360.edu',
      passwordHash: demoPassHash,
      role: 'faculty',
      phone: '+1 (617) 555-0142',
      avatarUrl: facultyAvatar,
      departmentId: 'dept-ee',
      departmentName: 'Electrical & Autonomous Systems',
      status: 'active',
      isDemo: true,
      themePreference: 'light',
      createdAt: '2025-09-01T09:00:00Z',
    },
    {
      id: 'usr-fac-4',
      name: 'Prof. Claire Sterling',
      email: 'csterling@campus360.edu',
      passwordHash: demoPassHash,
      role: 'faculty',
      phone: '+1 (617) 555-0143',
      avatarUrl: facultyAvatar,
      departmentId: 'dept-ba',
      departmentName: 'Technology Management & Finance',
      status: 'active',
      isDemo: true,
      themePreference: 'light',
      createdAt: '2025-09-01T09:00:00Z',
    },
    {
      id: 'usr-stu-1',
      name: 'Maya Chen',
      email: 'student@campus360.edu',
      passwordHash: demoPassHash,
      role: 'student',
      phone: '+1 (617) 555-0201',
      avatarUrl: studentAvatar,
      departmentId: 'dept-cs',
      departmentName: 'Computer Science & Engineering',
      status: 'active',
      isDemo: true,
      themePreference: 'light',
      notificationPreferences: { academic: true, examinations: true, fees: true, announcements: true },
      createdAt: '2025-09-05T09:00:00Z',
    },
    {
      id: 'usr-stu-2',
      name: 'Liam O’Connor',
      email: 'liam.oconnor@campus360.edu',
      passwordHash: demoPassHash,
      role: 'student',
      phone: '+1 (617) 555-0202',
      avatarUrl: studentAvatar,
      departmentId: 'dept-cs',
      departmentName: 'Computer Science & Engineering',
      status: 'active',
      isDemo: true,
      createdAt: '2025-09-05T09:00:00Z',
    },
    {
      id: 'usr-stu-3',
      name: 'Zara Al-Mansoor',
      email: 'zara.almansoor@campus360.edu',
      passwordHash: demoPassHash,
      role: 'student',
      phone: '+1 (617) 555-0203',
      avatarUrl: studentAvatar,
      departmentId: 'dept-ds',
      departmentName: 'Data Science & Artificial Intelligence',
      status: 'active',
      isDemo: true,
      createdAt: '2025-09-05T09:00:00Z',
    },
    {
      id: 'usr-stu-4',
      name: 'Noah Takahashi',
      email: 'noah.takahashi@campus360.edu',
      passwordHash: demoPassHash,
      role: 'student',
      phone: '+1 (617) 555-0204',
      avatarUrl: studentAvatar,
      departmentId: 'dept-ee',
      departmentName: 'Electrical & Autonomous Systems',
      status: 'active',
      isDemo: true,
      createdAt: '2025-09-05T09:00:00Z',
    },
    {
      id: 'usr-stu-5',
      name: 'Sofia Morales',
      email: 'sofia.morales@campus360.edu',
      passwordHash: demoPassHash,
      role: 'student',
      phone: '+1 (617) 555-0205',
      avatarUrl: studentAvatar,
      departmentId: 'dept-ba',
      departmentName: 'Technology Management & Finance',
      status: 'active',
      isDemo: true,
      createdAt: '2025-09-05T09:00:00Z',
    },
    {
      id: 'usr-stu-6',
      name: 'Ethan Brooks',
      email: 'ethan.brooks@campus360.edu',
      passwordHash: demoPassHash,
      role: 'student',
      phone: '+1 (617) 555-0206',
      avatarUrl: studentAvatar,
      departmentId: 'dept-cs',
      departmentName: 'Computer Science & Engineering',
      status: 'active',
      isDemo: true,
      createdAt: '2025-09-05T09:00:00Z',
    },
  ];

  const faculty: Faculty[] = [
    {
      id: 'fac-1',
      userId: 'usr-fac-1',
      name: 'Dr. Elena Rostova',
      email: 'faculty@campus360.edu',
      phone: '+1 (617) 555-0140',
      avatarUrl: facultyAvatar,
      employeeId: 'FAC-2019-014',
      departmentId: 'dept-cs',
      designation: 'Professor & Department Chair',
      qualification: 'Ph.D. Computer Science, MIT',
      assignedCourseIds: ['crs-cs301', 'crs-cs305', 'crs-cs204'],
      officeHours: 'Mon & Wed 14:00 - 16:00 · Gates Hall 412',
      joiningDate: '2019-08-15',
      employmentStatus: 'active',
      documents: [{ name: 'Faculty Appointment Letter.pdf', url: '#', uploadedAt: '2019-08-15' }],
      isDemo: true,
    },
    {
      id: 'fac-2',
      userId: 'usr-fac-2',
      name: 'Dr. Marcus Vance',
      email: 'mvance@campus360.edu',
      phone: '+1 (617) 555-0141',
      avatarUrl: facultyAvatar,
      employeeId: 'FAC-2020-027',
      departmentId: 'dept-ds',
      designation: 'Associate Professor',
      qualification: 'Ph.D. Machine Learning, Stanford University',
      assignedCourseIds: ['crs-ds310', 'crs-ds402'],
      officeHours: 'Tue & Thu 11:00 - 13:00 · Turing Center 208',
      joiningDate: '2020-01-10',
      employmentStatus: 'active',
      documents: [],
      isDemo: true,
    },
    {
      id: 'fac-3',
      userId: 'usr-fac-3',
      name: 'Dr. Aris Thorne',
      email: 'athorne@campus360.edu',
      phone: '+1 (617) 555-0142',
      avatarUrl: facultyAvatar,
      employeeId: 'FAC-2017-008',
      departmentId: 'dept-ee',
      designation: 'Professor of Robotics',
      qualification: 'Ph.D. Electrical Engineering, ETH Zurich',
      assignedCourseIds: ['crs-ee215', 'crs-ee340'],
      officeHours: 'Mon & Thu 15:00 - 17:00 · Maxwell Lab 104',
      joiningDate: '2017-09-01',
      employmentStatus: 'active',
      documents: [],
      isDemo: true,
    },
    {
      id: 'fac-4',
      userId: 'usr-fac-4',
      name: 'Prof. Claire Sterling',
      email: 'csterling@campus360.edu',
      phone: '+1 (617) 555-0143',
      avatarUrl: facultyAvatar,
      employeeId: 'FAC-2021-033',
      departmentId: 'dept-ba',
      designation: 'Assistant Professor',
      qualification: 'Ph.D. Financial Economics, Wharton',
      assignedCourseIds: ['crs-ba220', 'crs-ba330'],
      officeHours: 'Wed & Fri 10:00 - 12:00 · Sterling Hall 302',
      joiningDate: '2021-08-20',
      employmentStatus: 'active',
      documents: [],
      isDemo: true,
    },
  ];

  const students: Student[] = [
    {
      id: 'stu-1',
      userId: 'usr-stu-1',
      name: 'Maya Chen',
      email: 'student@campus360.edu',
      phone: '+1 (617) 555-0201',
      avatarUrl: studentAvatar,
      registrationNumber: 'NU-2024-CS-0101',
      departmentId: 'dept-cs',
      degreeProgram: 'BS Computer Science',
      semester: 5,
      sessionId: 'sess-2026-fall',
      enrollmentDate: '2024-09-01',
      academicStatus: 'active',
      guardianName: 'David Chen',
      guardianPhone: '+1 (617) 555-8812',
      guardianRelation: 'Father',
      address: '214 Beacon St, Apt 4B, Boston, MA',
      isDemo: true,
    },
    {
      id: 'stu-2',
      userId: 'usr-stu-2',
      name: 'Liam O’Connor',
      email: 'liam.oconnor@campus360.edu',
      phone: '+1 (617) 555-0202',
      avatarUrl: studentAvatar,
      registrationNumber: 'NU-2024-CS-0102',
      departmentId: 'dept-cs',
      degreeProgram: 'BS Software Engineering',
      semester: 5,
      sessionId: 'sess-2026-fall',
      enrollmentDate: '2024-09-01',
      academicStatus: 'active',
      guardianName: 'Siobhan O’Connor',
      guardianPhone: '+1 (617) 555-8824',
      guardianRelation: 'Mother',
      address: '78 Newbury St, Boston, MA',
      isDemo: true,
    },
    {
      id: 'stu-3',
      userId: 'usr-stu-3',
      name: 'Zara Al-Mansoor',
      email: 'zara.almansoor@campus360.edu',
      phone: '+1 (617) 555-0203',
      avatarUrl: studentAvatar,
      registrationNumber: 'NU-2024-DS-0201',
      departmentId: 'dept-ds',
      degreeProgram: 'BS Artificial Intelligence',
      semester: 5,
      sessionId: 'sess-2026-fall',
      enrollmentDate: '2024-09-01',
      academicStatus: 'active',
      guardianName: 'Tariq Al-Mansoor',
      guardianPhone: '+1 (617) 555-8835',
      guardianRelation: 'Father',
      address: '150 Charles St, Cambridge, MA',
      isDemo: true,
    },
    {
      id: 'stu-4',
      userId: 'usr-stu-4',
      name: 'Noah Takahashi',
      email: 'noah.takahashi@campus360.edu',
      phone: '+1 (617) 555-0204',
      avatarUrl: studentAvatar,
      registrationNumber: 'NU-2025-EE-0301',
      departmentId: 'dept-ee',
      degreeProgram: 'BS Robotics & Control',
      semester: 3,
      sessionId: 'sess-2026-fall',
      enrollmentDate: '2025-09-01',
      academicStatus: 'active',
      guardianName: 'Kenji Takahashi',
      guardianPhone: '+1 (617) 555-8840',
      guardianRelation: 'Father',
      address: '92 Kirkland St, Cambridge, MA',
      isDemo: true,
    },
    {
      id: 'stu-5',
      userId: 'usr-stu-5',
      name: 'Sofia Morales',
      email: 'sofia.morales@campus360.edu',
      phone: '+1 (617) 555-0205',
      avatarUrl: studentAvatar,
      registrationNumber: 'NU-2025-TM-0401',
      departmentId: 'dept-ba',
      degreeProgram: 'BS Quantitative Finance',
      semester: 3,
      sessionId: 'sess-2026-fall',
      enrollmentDate: '2025-09-01',
      academicStatus: 'active',
      guardianName: 'Elena Morales',
      guardianPhone: '+1 (617) 555-8851',
      guardianRelation: 'Mother',
      address: '44 Commonwealth Ave, Boston, MA',
      isDemo: true,
    },
    {
      id: 'stu-6',
      userId: 'usr-stu-6',
      name: 'Ethan Brooks',
      email: 'ethan.brooks@campus360.edu',
      phone: '+1 (617) 555-0206',
      avatarUrl: studentAvatar,
      registrationNumber: 'NU-2024-CS-0108',
      departmentId: 'dept-cs',
      degreeProgram: 'BS Computer Science',
      semester: 5,
      sessionId: 'sess-2026-fall',
      enrollmentDate: '2024-09-01',
      academicStatus: 'probation',
      guardianName: 'Arthur Brooks',
      guardianPhone: '+1 (617) 555-8869',
      guardianRelation: 'Father',
      address: '301 Harvard St, Brookline, MA',
      isDemo: true,
    },
  ];

  const courses: Course[] = [
    {
      id: 'crs-cs301',
      title: 'Distributed Systems & Cloud Architecture',
      code: 'CS-301',
      creditHours: 4,
      departmentId: 'dept-cs',
      instructorId: 'fac-1',
      semester: 5,
      prerequisites: ['CS-201', 'CS-204'],
      description: 'Consensus protocols, fault-tolerant replication, microservices orchestration, and distributed storage.',
      learningObjectives: [
        'Design Raft-based fault-tolerant state machines',
        'Analyze CAP theorem trade-offs in production storage',
        'Implement observable microservices with idempotent APIs',
      ],
      capacity: 60,
      materials: [
        { id: 'mat-1', title: 'Week 1-3: Consensus & Raft Slides', type: 'PDF', url: '#raft-slides', uploadedAt: '2026-09-04' },
        { id: 'mat-2', title: 'Lab Guide: Distributed KV Store', type: 'PDF', url: '#kv-lab', uploadedAt: '2026-09-12' },
      ],
    },
    {
      id: 'crs-cs305',
      title: 'Algorithms & Complexity Analysis',
      code: 'CS-305',
      creditHours: 3,
      departmentId: 'dept-cs',
      instructorId: 'fac-1',
      semester: 5,
      prerequisites: ['CS-102'],
      description: 'Dynamic programming, graph optimization, randomized algorithms, and NP-completeness reductions.',
      learningObjectives: [
        'Prove correctness and asymptotic bounds for network flow',
        'Formulate polynomial-time reductions for NP-hard problems',
      ],
      capacity: 65,
      materials: [
        { id: 'mat-3', title: 'Dynamic Programming & Memoization Notes', type: 'PDF', url: '#dp-notes', uploadedAt: '2026-09-06' },
      ],
    },
    {
      id: 'crs-cs204',
      title: 'Operating Systems & Kernel Design',
      code: 'CS-204',
      creditHours: 4,
      departmentId: 'dept-cs',
      instructorId: 'fac-1',
      semester: 4,
      prerequisites: ['CS-102'],
      description: 'Process scheduling, virtual memory, concurrency synchronization, and file system internals.',
      learningObjectives: [
        'Implement preemptive thread scheduling and mutex primitives',
        'Analyze page-replacement and virtual memory translation overhead',
      ],
      capacity: 60,
      materials: [],
    },
    {
      id: 'crs-ds310',
      title: 'Applied Machine Learning & Neural Networks',
      code: 'DS-310',
      creditHours: 4,
      departmentId: 'dept-ds',
      instructorId: 'fac-2',
      semester: 5,
      prerequisites: ['MATH-201'],
      description: 'Supervised learning, gradient optimization, deep representation learning, and model evaluation.',
      learningObjectives: [
        'Train and regularize deep neural architectures responsibly',
        'Evaluate precision-recall and calibration on skewed datasets',
      ],
      capacity: 55,
      materials: [
        { id: 'mat-4', title: 'Backpropagation & Transformers Workbook', type: 'Notebook', url: '#ml-nb', uploadedAt: '2026-09-08' },
      ],
    },
    {
      id: 'crs-ds402',
      title: 'Statistical Inference & Experiment Design',
      code: 'DS-402',
      creditHours: 3,
      departmentId: 'dept-ds',
      instructorId: 'fac-2',
      semester: 5,
      prerequisites: ['STAT-210'],
      description: 'Bayesian inference, A/B hypothesis testing, causal inference, and regression diagnostics.',
      learningObjectives: ['Design statistically powered multi-arm experiments'],
      capacity: 50,
      materials: [],
    },
    {
      id: 'crs-ee215',
      title: 'Embedded Microcontrollers & Real-Time Firmware',
      code: 'EE-215',
      creditHours: 3,
      departmentId: 'dept-ee',
      instructorId: 'fac-3',
      semester: 3,
      prerequisites: ['EE-101'],
      description: 'ARM Cortex architecture, interrupt service routines, DMA pipelines, and RTOS scheduling.',
      learningObjectives: ['Build deterministic real-time sensor telemetry loops'],
      capacity: 45,
      materials: [],
    },
    {
      id: 'crs-ba220',
      title: 'Quantitative Corporate Finance',
      code: 'TM-220',
      creditHours: 3,
      departmentId: 'dept-ba',
      instructorId: 'fac-4',
      semester: 3,
      prerequisites: ['ECON-101'],
      description: 'Discounted cash flow valuation, capital structure, portfolio optimization, and risk modeling.',
      learningObjectives: ['Model risk-adjusted enterprise valuations'],
      capacity: 70,
      materials: [],
    },
  ];

  const enrollments: Enrollment[] = [
    { id: 'enr-1', studentId: 'stu-1', courseId: 'crs-cs301', sessionId: 'sess-2026-fall', semester: 5, enrolledAt: '2026-08-28' },
    { id: 'enr-2', studentId: 'stu-1', courseId: 'crs-cs305', sessionId: 'sess-2026-fall', semester: 5, enrolledAt: '2026-08-28' },
    { id: 'enr-3', studentId: 'stu-1', courseId: 'crs-ds310', sessionId: 'sess-2026-fall', semester: 5, enrolledAt: '2026-08-28' },
    { id: 'enr-4', studentId: 'stu-1', courseId: 'crs-ds402', sessionId: 'sess-2026-fall', semester: 5, enrolledAt: '2026-08-28' },
    { id: 'enr-5', studentId: 'stu-2', courseId: 'crs-cs301', sessionId: 'sess-2026-fall', semester: 5, enrolledAt: '2026-08-28' },
    { id: 'enr-6', studentId: 'stu-2', courseId: 'crs-cs305', sessionId: 'sess-2026-fall', semester: 5, enrolledAt: '2026-08-28' },
    { id: 'enr-7', studentId: 'stu-3', courseId: 'crs-ds310', sessionId: 'sess-2026-fall', semester: 5, enrolledAt: '2026-08-28' },
    { id: 'enr-8', studentId: 'stu-3', courseId: 'crs-ds402', sessionId: 'sess-2026-fall', semester: 5, enrolledAt: '2026-08-28' },
    { id: 'enr-9', studentId: 'stu-4', courseId: 'crs-ee215', sessionId: 'sess-2026-fall', semester: 3, enrolledAt: '2026-08-28' },
    { id: 'enr-10', studentId: 'stu-5', courseId: 'crs-ba220', sessionId: 'sess-2026-fall', semester: 3, enrolledAt: '2026-08-28' },
    { id: 'enr-11', studentId: 'stu-6', courseId: 'crs-cs301', sessionId: 'sess-2026-fall', semester: 5, enrolledAt: '2026-08-29' },
    { id: 'enr-12', studentId: 'stu-6', courseId: 'crs-cs305', sessionId: 'sess-2026-fall', semester: 5, enrolledAt: '2026-08-29' },
  ];

  const attendanceDates = [
    '2026-11-16', '2026-11-18', '2026-11-20', '2026-11-23', '2026-11-25',
    '2026-11-27', '2026-11-30', '2026-12-02', '2026-12-04', '2026-12-07',
  ];

  const attendance: AttendanceRecord[] = [];
  let attIdx = 1;
  for (const enr of enrollments) {
    for (let i = 0; i < attendanceDates.length; i++) {
      let status: 'present' | 'absent' | 'late' = 'present';
      if (enr.studentId === 'stu-6' && i % 3 === 0) status = 'absent';
      else if (enr.studentId === 'stu-1' && enr.courseId === 'crs-ds402' && (i === 2 || i === 5 || i === 8)) status = 'absent';
      else if (enr.studentId === 'stu-1' && i === 4) status = 'late';
      else if (enr.studentId === 'stu-2' && i === 7) status = 'absent';

      attendance.push({
        id: `att-${attIdx++}`,
        studentId: enr.studentId,
        courseId: enr.courseId,
        date: attendanceDates[i],
        status,
        markedBy: 'fac-1',
        semester: enr.semester,
      });
    }
  }

  const timetables: TimetableSlot[] = [
    { id: 'tt-1', courseId: 'crs-cs301', facultyId: 'fac-1', departmentId: 'dept-cs', semester: 5, classroom: 'Gates Hall 201', day: 'Monday', startTime: '09:00', endTime: '10:30', color: '#1E40AF' },
    { id: 'tt-2', courseId: 'crs-cs305', facultyId: 'fac-1', departmentId: 'dept-cs', semester: 5, classroom: 'Gates Hall 105', day: 'Monday', startTime: '11:00', endTime: '12:30', color: '#4F46E5' },
    { id: 'tt-3', courseId: 'crs-ds310', facultyId: 'fac-2', departmentId: 'dept-ds', semester: 5, classroom: 'Turing Center 302', day: 'Tuesday', startTime: '10:00', endTime: '11:30', color: '#0369A1' },
    { id: 'tt-4', courseId: 'crs-ds402', facultyId: 'fac-2', departmentId: 'dept-ds', semester: 5, classroom: 'Turing Center 110', day: 'Wednesday', startTime: '09:00', endTime: '10:30', color: '#6D28D9' },
    { id: 'tt-5', courseId: 'crs-cs301', facultyId: 'fac-1', departmentId: 'dept-cs', semester: 5, classroom: 'Gates Hall 201', day: 'Wednesday', startTime: '13:00', endTime: '14:30', color: '#1E40AF' },
    { id: 'tt-6', courseId: 'crs-ee215', facultyId: 'fac-3', departmentId: 'dept-ee', semester: 3, classroom: 'Maxwell Lab 102', day: 'Thursday', startTime: '09:30', endTime: '11:00', color: '#0F766E' },
    { id: 'tt-7', courseId: 'crs-ba220', facultyId: 'fac-4', departmentId: 'dept-ba', semester: 3, classroom: 'Sterling Hall 204', day: 'Friday', startTime: '10:00', endTime: '11:30', color: '#B45309' },
    { id: 'tt-8', courseId: 'crs-cs305', facultyId: 'fac-1', departmentId: 'dept-cs', semester: 5, classroom: 'Gates Hall 105', day: 'Thursday', startTime: '14:00', endTime: '15:30', color: '#4F46E5' },
  ];

  const assignments: Assignment[] = [
    {
      id: 'asg-1',
      courseId: 'crs-cs301',
      facultyId: 'fac-1',
      title: 'Raft Leader Election & Log Replication Prototype',
      description: 'Implement a 3-node Raft cluster in Go or TypeScript supporting leader election, heartbeat RPCs, and log commitment under simulated packet loss.',
      deadline: '2026-12-18T23:59:00Z',
      totalMarks: 100,
      attachments: [{ name: 'Raft-Assignment-Spec.pdf', url: '#raft-spec' }],
      createdAt: '2026-11-28T10:00:00Z',
    },
    {
      id: 'asg-2',
      courseId: 'crs-cs305',
      facultyId: 'fac-1',
      title: 'Network Flow & Bipartite Matching Problem Set',
      description: 'Solve 4 algorithmic optimization problems with formal proof of Ford-Fulkerson / Dinic complexity bounds.',
      deadline: '2026-12-15T23:59:00Z',
      totalMarks: 50,
      attachments: [],
      createdAt: '2026-11-25T09:00:00Z',
    },
    {
      id: 'asg-3',
      courseId: 'crs-ds310',
      facultyId: 'fac-2',
      title: 'Transformer Attention Visualization Lab',
      description: 'Fine-tune a compact transformer encoder on academic abstracts and plot multi-head attention weights across layers.',
      deadline: '2026-12-20T23:59:00Z',
      totalMarks: 100,
      attachments: [],
      createdAt: '2026-12-01T12:00:00Z',
    },
  ];

  const submissions: Submission[] = [
    {
      id: 'sub-1',
      assignmentId: 'asg-2',
      studentId: 'stu-1',
      courseId: 'crs-cs305',
      files: [{ name: 'maya_chen_network_flow_solutions.pdf', url: '#sub-1' }],
      notes: 'Included runtime benchmarks for Dinic vs Edmonds-Karp.',
      submittedAt: '2026-12-10T18:20:00Z',
      marks: 47,
      feedback: 'Excellent formal proof of level-graph phase bounds. Clean benchmark visualization.',
      status: 'graded',
    },
    {
      id: 'sub-2',
      assignmentId: 'asg-1',
      studentId: 'stu-2',
      courseId: 'crs-cs301',
      files: [{ name: 'liam_raft_cluster.zip', url: '#sub-2' }],
      notes: 'All 12 chaos-testing scenarios pass.',
      submittedAt: '2026-12-11T14:10:00Z',
      status: 'under_review',
    },
  ];

  const examinations: Examination[] = [
    { id: 'exm-1', courseId: 'crs-cs301', title: 'CS-301 Final Examination', examType: 'final', date: '2026-12-19', startTime: '09:00', room: 'Main Auditorium A', totalMarks: 100, semester: 5, published: true },
    { id: 'exm-2', courseId: 'crs-cs305', title: 'CS-305 Final Examination', examType: 'final', date: '2026-12-21', startTime: '13:30', room: 'Gates Hall 101', totalMarks: 100, semester: 5, published: true },
    { id: 'exm-3', courseId: 'crs-ds310', title: 'DS-310 Midterm Assessment', examType: 'midterm', date: '2026-11-10', startTime: '10:00', room: 'Turing Center 302', totalMarks: 100, semester: 5, published: true },
    { id: 'exm-4', courseId: 'crs-ds402', title: 'DS-402 Practical Exam', examType: 'practical', date: '2026-12-17', startTime: '11:00', room: 'Data Lab 204', totalMarks: 100, semester: 5, published: true },
  ];

  const results: Result[] = [
    // Maya Chen historical + current courses
    { id: 'res-1', studentId: 'stu-1', courseId: 'crs-cs204', obtainedMarks: 91, totalMarks: 100, grade: 'A+', gradePoints: 4.0, semester: 4, published: true, updatedAt: '2026-05-18' },
    { id: 'res-2', studentId: 'stu-1', courseId: 'crs-cs301', examinationId: 'exm-1', obtainedMarks: 88, totalMarks: 100, grade: 'A', gradePoints: 4.0, semester: 5, published: true, updatedAt: '2026-12-08' },
    { id: 'res-3', studentId: 'stu-1', courseId: 'crs-cs305', examinationId: 'exm-2', obtainedMarks: 84, totalMarks: 100, grade: 'A-', gradePoints: 3.7, semester: 5, published: true, updatedAt: '2026-12-08' },
    { id: 'res-4', studentId: 'stu-1', courseId: 'crs-ds310', examinationId: 'exm-3', obtainedMarks: 79, totalMarks: 100, grade: 'B+', gradePoints: 3.3, semester: 5, published: true, updatedAt: '2026-11-15' },
    { id: 'res-5', studentId: 'stu-1', courseId: 'crs-ds402', examinationId: 'exm-4', obtainedMarks: 66, totalMarks: 100, grade: 'B-', gradePoints: 2.7, semester: 5, published: true, updatedAt: '2026-12-09' },
    // Other students
    { id: 'res-6', studentId: 'stu-2', courseId: 'crs-cs301', obtainedMarks: 82, totalMarks: 100, grade: 'A-', gradePoints: 3.7, semester: 5, published: true, updatedAt: '2026-12-08' },
    { id: 'res-7', studentId: 'stu-2', courseId: 'crs-cs305', obtainedMarks: 77, totalMarks: 100, grade: 'B+', gradePoints: 3.3, semester: 5, published: true, updatedAt: '2026-12-08' },
    { id: 'res-8', studentId: 'stu-3', courseId: 'crs-ds310', obtainedMarks: 93, totalMarks: 100, grade: 'A+', gradePoints: 4.0, semester: 5, published: true, updatedAt: '2026-11-15' },
    { id: 'res-9', studentId: 'stu-3', courseId: 'crs-ds402', obtainedMarks: 89, totalMarks: 100, grade: 'A', gradePoints: 4.0, semester: 5, published: true, updatedAt: '2026-12-09' },
    { id: 'res-10', studentId: 'stu-6', courseId: 'crs-cs301', obtainedMarks: 58, totalMarks: 100, grade: 'C', gradePoints: 2.0, semester: 5, published: true, updatedAt: '2026-12-08' },
    { id: 'res-11', studentId: 'stu-6', courseId: 'crs-cs305', obtainedMarks: 52, totalMarks: 100, grade: 'D', gradePoints: 1.0, semester: 5, published: true, updatedAt: '2026-12-08' },
  ];

  const feeRecords: FeeRecord[] = [
    {
      id: 'fee-1',
      challanNumber: 'CH-2026-5011',
      studentId: 'stu-1',
      feeType: 'Semester Tuition',
      semester: 5,
      totalAmount: 4800,
      concessionAmount: 800,
      concessionReason: 'Merit Dean Scholarship (16.7%)',
      paidAmount: 4000,
      remainingBalance: 0,
      dueDate: '2026-09-20',
      paymentStatus: 'paid',
      paymentHistory: [
        { id: 'pay-1', amount: 4000, method: 'Bank Challan Transfer (Demo)', reference: 'TXN-NB-99412', paidAt: '2026-09-14T11:30:00Z', recordedBy: 'Hannah Lindqvist' },
      ],
      createdAt: '2026-08-25',
    },
    {
      id: 'fee-2',
      challanNumber: 'CH-2026-5012',
      studentId: 'stu-1',
      feeType: 'Examination Fee',
      semester: 5,
      totalAmount: 350,
      concessionAmount: 0,
      paidAmount: 0,
      remainingBalance: 350,
      dueDate: '2026-12-16',
      paymentStatus: 'pending',
      paymentHistory: [],
      createdAt: '2026-11-20',
    },
    {
      id: 'fee-3',
      challanNumber: 'CH-2026-5013',
      studentId: 'stu-2',
      feeType: 'Semester Tuition',
      semester: 5,
      totalAmount: 4800,
      concessionAmount: 0,
      paidAmount: 2400,
      remainingBalance: 2400,
      dueDate: '2026-12-20',
      paymentStatus: 'partially_paid',
      paymentHistory: [
        { id: 'pay-2', amount: 2400, method: 'Installment Plan (Demo)', reference: 'TXN-NB-99580', paidAt: '2026-09-18T10:15:00Z', recordedBy: 'Hannah Lindqvist' },
      ],
      createdAt: '2026-08-25',
    },
    {
      id: 'fee-4',
      challanNumber: 'CH-2026-5014',
      studentId: 'stu-6',
      feeType: 'Semester Tuition',
      semester: 5,
      totalAmount: 4800,
      concessionAmount: 0,
      paidAmount: 0,
      remainingBalance: 4800,
      dueDate: '2026-11-15',
      paymentStatus: 'overdue',
      paymentHistory: [],
      createdAt: '2026-08-25',
    },
    {
      id: 'fee-5',
      challanNumber: 'CH-2026-5015',
      studentId: 'stu-3',
      feeType: 'Semester Tuition',
      semester: 5,
      totalAmount: 5000,
      concessionAmount: 1000,
      concessionReason: 'AI Research Fellowship',
      paidAmount: 4000,
      remainingBalance: 0,
      dueDate: '2026-09-20',
      paymentStatus: 'paid',
      paymentHistory: [
        { id: 'pay-3', amount: 4000, method: 'Wire Record (Demo)', reference: 'TXN-NB-99104', paidAt: '2026-09-10T09:00:00Z', recordedBy: 'Hannah Lindqvist' },
      ],
      createdAt: '2026-08-25',
    },
  ];

  const libraryBooks: LibraryBook[] = [
    { id: 'bk-1', title: 'Designing Data-Intensive Applications', author: 'Martin Kleppmann', isbn: '978-1449373320', publisher: 'O’Reilly Media', category: 'Distributed Systems', publicationYear: 2017, totalCopies: 8, availableCopies: 5, shelfLocation: 'CS-A12' },
    { id: 'bk-2', title: 'Introduction to Algorithms (CLRS)', author: 'Cormen, Leiserson, Rivest, Stein', isbn: '978-0262046305', publisher: 'MIT Press', category: 'Algorithms', publicationYear: 2022, totalCopies: 12, availableCopies: 9, shelfLocation: 'CS-B04' },
    { id: 'bk-3', title: 'Pattern Recognition and Machine Learning', author: 'Christopher M. Bishop', isbn: '978-0387310732', publisher: 'Springer', category: 'Artificial Intelligence', publicationYear: 2006, totalCopies: 6, availableCopies: 4, shelfLocation: 'AI-C08' },
    { id: 'bk-4', title: 'Operating Systems: Three Easy Pieces', author: 'Remzi H. Arpaci-Dusseau', isbn: '978-1985086593', publisher: 'Arpaci-Dusseau Books', category: 'Systems', publicationYear: 2018, totalCopies: 10, availableCopies: 8, shelfLocation: 'CS-A03' },
    { id: 'bk-5', title: 'Deep Learning', author: 'Ian Goodfellow, Yoshua Bengio', isbn: '978-0262035613', publisher: 'MIT Press', category: 'Artificial Intelligence', publicationYear: 2016, totalCopies: 7, availableCopies: 5, shelfLocation: 'AI-C01' },
    { id: 'bk-6', title: 'Principles of Corporate Finance', author: 'Brealey, Myers, Allen', isbn: '978-1260013900', publisher: 'McGraw-Hill', category: 'Finance', publicationYear: 2020, totalCopies: 9, availableCopies: 7, shelfLocation: 'FN-D11' },
  ];

  const bookTransactions: BookTransaction[] = [
    { id: 'btx-1', studentId: 'stu-1', bookId: 'bk-1', issueDate: '2026-12-01', dueDate: '2026-12-22', status: 'borrowed' },
    { id: 'btx-2', studentId: 'stu-2', bookId: 'bk-2', issueDate: '2026-11-15', dueDate: '2026-12-05', status: 'overdue' },
    { id: 'btx-3', studentId: 'stu-3', bookId: 'bk-3', issueDate: '2026-11-20', dueDate: '2026-12-10', returnDate: '2026-12-09', status: 'returned' },
  ];

  const announcements: Announcement[] = [
    {
      id: 'ann-1',
      title: 'Fall 2026 Final Examination Schedule Published',
      description: 'Room assignments and seating charts for Fall 2026 final examinations are now live. Students must bring their digital or printed CAMPUS360 ID card to every exam hall.',
      audience: 'all',
      priority: 'important',
      createdBy: 'usr-admin-1',
      createdByName: 'Hannah Lindqvist · Registrar Office',
      date: '2026-12-10T09:00:00Z',
    },
    {
      id: 'ann-2',
      title: 'CS-301 Distributed Systems Lab Extension & Office Hours',
      description: 'Extra TA lab hours will be held in Gates Hall 204 this Thursday 16:00–19:00 ahead of the Raft Leader Election submission deadline.',
      audience: 'department',
      departmentId: 'dept-cs',
      priority: 'normal',
      createdBy: 'usr-fac-1',
      createdByName: 'Dr. Elena Rostova',
      date: '2026-12-11T14:30:00Z',
    },
    {
      id: 'ann-3',
      title: 'Examination Fee Clearance Reminder',
      description: 'Students with pending Fall 2026 examination fee challans are advised to settle balances prior to December 16 to avoid transcript holds.',
      audience: 'students',
      priority: 'urgent',
      createdBy: 'usr-admin-1',
      createdByName: 'Office of Student Finance',
      date: '2026-12-11T16:00:00Z',
    },
  ];

  const notifications: NotificationItem[] = [
    {
      id: 'not-1',
      userId: 'usr-stu-1',
      title: 'Low Attendance Warning: DS-402',
      message: 'Your attendance in DS-402 Statistical Inference is currently 70%, below the 75% minimum requirement.',
      category: 'attendance',
      read: false,
      createdAt: '2026-12-11T08:30:00Z',
    },
    {
      id: 'not-2',
      userId: 'usr-stu-1',
      title: 'Assignment Graded: Network Flow Problem Set',
      message: 'Dr. Elena Rostova graded your CS-305 submission: 47/50.',
      category: 'assignment',
      read: false,
      createdAt: '2026-12-10T19:15:00Z',
    },
    {
      id: 'not-3',
      userId: 'usr-stu-1',
      title: 'Fee Challan Due Dec 16',
      message: 'Examination Fee CH-2026-5012 ($350) is pending clearance.',
      category: 'fee',
      read: true,
      createdAt: '2026-12-09T11:00:00Z',
    },
    {
      id: 'not-4',
      userId: 'usr-fac-1',
      title: 'New Assignment Submission: CS-301',
      message: "Liam O'Connor submitted Raft Leader Election & Log Replication Prototype.",
      category: 'assignment',
      read: false,
      createdAt: '2026-12-11T14:12:00Z',
    },
  ];

  const aiConversations: AIConversation[] = [
    {
      id: 'ai-conv-1',
      userId: 'usr-stu-1',
      title: 'Raft Consensus Leader Election Walkthrough',
      subject: 'Distributed Systems (CS-301)',
      difficulty: 'Intermediate',
      messages: [
        {
          id: 'msg-1',
          role: 'user',
          content: 'Explain how Raft prevents split-brain during leader election.',
          mode: 'qa',
          createdAt: '2026-12-10T15:00:00Z',
        },
        {
          id: 'msg-2',
          role: 'assistant',
          content:
            'Raft prevents split-brain using two core invariants:\n\n1. **Majority Quorum**: A candidate must receive votes from a strict majority of nodes (`floor(N/2) + 1`) in a given term to become leader. Because any two majorities overlap by at least one node, at most one leader can be elected per term.\n2. **Monotonic Terms & Randomized Timeouts**: Each node votes at most once per term on a first-come-first-served basis, provided the candidate’s log is at least as up-to-date as the voter’s. Randomized election timeouts (typically 150ms–300ms) break symmetry so split votes resolve quickly.',
          mode: 'qa',
          createdAt: '2026-12-10T15:00:05Z',
        },
      ],
      updatedAt: '2026-12-10T15:00:05Z',
    },
  ];

  const activityLogs: ActivityLog[] = [
    {
      id: 'log-1',
      userId: 'usr-admin-1',
      userName: 'Hannah Lindqvist',
      userRole: 'university_admin',
      action: 'Published Fall 2026 Final Examination Schedule',
      module: 'Examinations',
      timestamp: '2026-12-10T09:05:00Z',
    },
    {
      id: 'log-2',
      userId: 'usr-fac-1',
      userName: 'Dr. Elena Rostova',
      userRole: 'faculty',
      action: 'Graded CS-305 Network Flow submissions',
      module: 'Assignments',
      timestamp: '2026-12-10T19:15:00Z',
    },
    {
      id: 'log-3',
      userId: 'usr-super-1',
      userName: 'Dr. Evelyn Mercer',
      userRole: 'super_admin',
      action: 'Verified Fall 2026 Grading Scale & Attendance Policy (75% threshold)',
      module: 'Settings',
      timestamp: '2026-12-09T11:20:00Z',
    },
  ];

  return {
    users,
    students,
    faculty,
    departments,
    courses,
    enrollments,
    attendance,
    timetables,
    assignments,
    submissions,
    examinations,
    results,
    feeRecords,
    libraryBooks,
    bookTransactions,
    announcements,
    notifications,
    aiConversations,
    academicSessions,
    activityLogs,
    settings,
  };
}

export function getDb(): CampusDatabase {
  if (dbState) return dbState;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      dbState = JSON.parse(raw) as CampusDatabase;
      return dbState;
    } catch (err) {
      console.error('[CAMPUS360] Failed to parse DB file, re-initializing seed:', err);
    }
  }
  dbState = createInitialSeedData();
  saveDb();
  return dbState;
}

export function saveDb(): void {
  if (!dbState) return;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(dbState, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_FILE);
}

export function resetDbToSeed(): CampusDatabase {
  dbState = createInitialSeedData();
  saveDb();
  return dbState;
}

export function logActivity(userId: string, userName: string, userRole: UserRole, action: string, module: string): void {
  const db = getDb();
  db.activityLogs.unshift({
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    userId,
    userName,
    userRole,
    action,
    module,
    timestamp: new Date().toISOString(),
  });
  if (db.activityLogs.length > 250) {
    db.activityLogs = db.activityLogs.slice(0, 250);
  }
  saveDb();
}

export function createNotification(
  userId: string,
  title: string,
  message: string,
  category: NotificationItem['category']
): void {
  const db = getDb();
  db.notifications.unshift({
    id: `not-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    userId,
    title,
    message,
    category,
    read: false,
    createdAt: new Date().toISOString(),
  });
  saveDb();
}

export function calculateGradeFromScale(
  obtained: number,
  total: number,
  scale: GradingScaleRule[]
): { grade: string; gradePoints: number; percentage: number } {
  const pct = total > 0 ? Math.round((obtained / total) * 1000) / 10 : 0;
  const sorted = [...scale].sort((a, b) => b.minPercent - a.minPercent);
  for (const rule of sorted) {
    if (pct >= rule.minPercent) {
      return { grade: rule.grade, gradePoints: rule.points, percentage: pct };
    }
  }
  return { grade: 'F', gradePoints: 0, percentage: pct };
}
