export type UserRole = 'super_admin' | 'university_admin' | 'faculty' | 'student';

export type AcademicStatus = 'active' | 'probation' | 'graduated' | 'suspended' | 'inactive';
export type AttendanceStatus = 'present' | 'absent' | 'late';
export type SubmissionStatus = 'not_submitted' | 'submitted' | 'under_review' | 'graded' | 'late_submission';
export type FeeStatus = 'paid' | 'pending' | 'partially_paid' | 'overdue';
export type BookTransactionStatus = 'borrowed' | 'returned' | 'overdue' | 'reserved';
export type ExamType = 'midterm' | 'final' | 'quiz' | 'assignment' | 'practical';
export type NotificationCategory = 'academic' | 'examination' | 'assignment' | 'attendance' | 'fee' | 'announcement' | 'library';

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash?: string;
  role: UserRole;
  phone: string;
  avatarUrl: string;
  departmentId?: string;
  departmentName?: string;
  status: 'active' | 'inactive';
  isDemo?: boolean;
  themePreference?: 'light' | 'dark';
  notificationPreferences?: {
    academic: boolean;
    examinations: boolean;
    fees: boolean;
    announcements: boolean;
  };
  createdAt: string;
}

export interface Student {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone: string;
  avatarUrl: string;
  registrationNumber: string;
  departmentId: string;
  degreeProgram: string;
  semester: number;
  sessionId: string;
  enrollmentDate: string;
  academicStatus: AcademicStatus;
  guardianName: string;
  guardianPhone: string;
  guardianRelation: string;
  address: string;
  isDemo?: boolean;
}

export interface Faculty {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone: string;
  avatarUrl: string;
  employeeId: string;
  departmentId: string;
  designation: string;
  qualification: string;
  assignedCourseIds: string[];
  officeHours: string;
  joiningDate: string;
  employmentStatus: 'active' | 'on_leave' | 'inactive';
  documents: { name: string; url: string; uploadedAt: string }[];
  isDemo?: boolean;
}

export interface Department {
  id: string;
  name: string;
  code: string;
  headOfDepartmentId?: string;
  headOfDepartmentName?: string;
  degreePrograms: string[];
  description: string;
  establishedYear: number;
}

export interface Course {
  id: string;
  title: string;
  code: string;
  creditHours: number;
  departmentId: string;
  instructorId: string;
  semester: number;
  prerequisites: string[];
  description: string;
  learningObjectives: string[];
  capacity: number;
  outlineUrl?: string;
  materials: { id: string; title: string; type: string; url: string; uploadedAt: string }[];
}

export interface Enrollment {
  id: string;
  studentId: string;
  courseId: string;
  sessionId: string;
  semester: number;
  enrolledAt: string;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  courseId: string;
  date: string;
  status: AttendanceStatus;
  markedBy: string;
  semester: number;
  remarks?: string;
}

export interface TimetableSlot {
  id: string;
  courseId: string;
  facultyId: string;
  departmentId: string;
  semester: number;
  classroom: string;
  day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';
  startTime: string;
  endTime: string;
  color: string;
}

export interface Assignment {
  id: string;
  courseId: string;
  facultyId: string;
  title: string;
  description: string;
  deadline: string;
  totalMarks: number;
  attachments: { name: string; url: string }[];
  createdAt: string;
}

export interface Submission {
  id: string;
  assignmentId: string;
  studentId: string;
  courseId: string;
  files: { name: string; url: string }[];
  notes?: string;
  submittedAt: string;
  marks?: number;
  feedback?: string;
  status: SubmissionStatus;
}

export interface Examination {
  id: string;
  courseId: string;
  title: string;
  examType: ExamType;
  date: string;
  startTime: string;
  room: string;
  totalMarks: number;
  semester: number;
  published: boolean;
}

export interface Result {
  id: string;
  examinationId?: string;
  studentId: string;
  courseId: string;
  obtainedMarks: number;
  totalMarks: number;
  grade: string;
  gradePoints: number;
  semester: number;
  published: boolean;
  updatedAt: string;
}

export interface FeeRecord {
  id: string;
  challanNumber: string;
  studentId: string;
  feeType: 'Semester Tuition' | 'Admission Fee' | 'Examination Fee' | 'Library & Lab Fee' | 'Hostel & Transport';
  semester: number;
  totalAmount: number;
  concessionAmount: number;
  concessionReason?: string;
  paidAmount: number;
  remainingBalance: number;
  dueDate: string;
  paymentStatus: FeeStatus;
  paymentHistory: {
    id: string;
    amount: number;
    method: string;
    reference: string;
    paidAt: string;
    recordedBy: string;
  }[];
  createdAt: string;
}

export interface LibraryBook {
  id: string;
  title: string;
  author: string;
  isbn: string;
  publisher: string;
  category: string;
  publicationYear: number;
  totalCopies: number;
  availableCopies: number;
  shelfLocation: string;
}

export interface BookTransaction {
  id: string;
  studentId: string;
  bookId: string;
  issueDate: string;
  dueDate: string;
  returnDate?: string;
  status: BookTransactionStatus;
}

export interface Announcement {
  id: string;
  title: string;
  description: string;
  audience: 'all' | 'students' | 'faculty' | 'department';
  departmentId?: string;
  priority: 'normal' | 'important' | 'urgent';
  createdBy: string;
  createdByName: string;
  date: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  category: NotificationCategory;
  read: boolean;
  createdAt: string;
}

export interface AIMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode?: string;
  createdAt: string;
  isOfflineFallback?: boolean;
}

export interface AIConversation {
  id: string;
  userId: string;
  title: string;
  subject: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  messages: AIMessage[];
  updatedAt: string;
}

export interface AcademicSession {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  active: boolean;
}

export interface ActivityLog {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  action: string;
  module: string;
  timestamp: string;
}

export interface GradingScaleRule {
  minPercent: number;
  grade: string;
  points: number;
}

export interface UniversitySettings {
  universityName: string;
  tagline: string;
  address: string;
  contactEmail: string;
  logoText: string;
  minAttendancePercent: number;
  warningAttendancePercent: number;
  currentSemesterLabel: string;
  gradingScale: GradingScaleRule[];
}

export interface PerformanceAnalysisResult {
  studentId: string;
  studentName: string;
  registrationNumber: string;
  metrics: {
    cgpa: number;
    attendancePercent: number;
    completedCredits: number;
    gradedCourses: number;
    submissionRate: number;
    performanceScore: number;
  };
  subjectBreakdown: {
    courseCode: string;
    courseTitle: string;
    marksPercent: number;
    grade: string;
    attendancePercent: number;
  }[];
  semesterTrend: {
    semester: string;
    gpa: number;
    attendance: number;
  }[];
  aiInsights: {
    summary: string;
    academicPerformance: string;
    attendanceAnalysis: string;
    subjectStrengths: string[];
    subjectWeaknesses: string[];
    improvementOpportunities: string[];
    studyRecommendations: string[];
    revisionSchedule: { day: string; focus: string; duration: string }[];
  };
  generatedAt: string;
  usedFallback: boolean;
}
