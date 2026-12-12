import mongoose, { Schema } from 'mongoose';

const UserSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ['super_admin', 'university_admin', 'faculty', 'student'],
      required: true,
      index: true,
    },
    phone: { type: String, default: '' },
    avatarUrl: { type: String, default: '' },
    departmentId: { type: String, index: true },
    departmentName: { type: String },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
    isDemo: { type: Boolean, default: false },
    themePreference: { type: String, enum: ['light', 'dark'], default: 'light' },
  },
  { timestamps: true }
);

const StudentSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, index: true },
    phone: { type: String, default: '' },
    avatarUrl: { type: String, default: '' },
    registrationNumber: { type: String, required: true, unique: true, index: true },
    departmentId: { type: String, required: true, index: true },
    degreeProgram: { type: String, required: true },
    semester: { type: Number, required: true, index: true },
    sessionId: { type: String, required: true },
    enrollmentDate: { type: String, required: true },
    academicStatus: {
      type: String,
      enum: ['active', 'probation', 'graduated', 'suspended', 'inactive'],
      default: 'active',
    },
    guardianName: { type: String, default: '' },
    guardianPhone: { type: String, default: '' },
    guardianRelation: { type: String, default: '' },
    address: { type: String, default: '' },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const FacultySchema = new Schema(
  {
    id: { type: String, required: true, unique: true, index: true },
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, index: true },
    phone: { type: String, default: '' },
    avatarUrl: { type: String, default: '' },
    employeeId: { type: String, required: true, unique: true, index: true },
    departmentId: { type: String, required: true, index: true },
    designation: { type: String, required: true },
    qualification: { type: String, required: true },
    assignedCourseIds: [{ type: String }],
    officeHours: { type: String, default: '' },
    joiningDate: { type: String, required: true },
    employmentStatus: { type: String, enum: ['active', 'on_leave', 'inactive'], default: 'active' },
    documents: [{ name: String, url: String, uploadedAt: String }],
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const DepartmentSchema = new Schema({
  id: { type: String, required: true, unique: true, index: true },
  name: { type: String, required: true },
  code: { type: String, required: true, unique: true, index: true },
  headOfDepartmentId: { type: String },
  headOfDepartmentName: { type: String },
  degreePrograms: [{ type: String }],
  description: { type: String, default: '' },
  establishedYear: { type: Number },
});

const CourseSchema = new Schema({
  id: { type: String, required: true, unique: true, index: true },
  title: { type: String, required: true },
  code: { type: String, required: true, unique: true, index: true },
  creditHours: { type: Number, required: true },
  departmentId: { type: String, required: true, index: true },
  instructorId: { type: String, required: true, index: true },
  semester: { type: Number, required: true, index: true },
  prerequisites: [{ type: String }],
  description: { type: String, default: '' },
  learningObjectives: [{ type: String }],
  capacity: { type: Number, default: 60 },
  outlineUrl: { type: String },
  materials: [{ id: String, title: String, type: String, url: String, uploadedAt: String }],
});

const EnrollmentSchema = new Schema({
  id: { type: String, required: true, unique: true },
  studentId: { type: String, required: true, index: true },
  courseId: { type: String, required: true, index: true },
  sessionId: { type: String, required: true },
  semester: { type: Number, required: true },
  enrolledAt: { type: String, required: true },
});
EnrollmentSchema.index({ studentId: 1, courseId: 1 }, { unique: true });

const AttendanceSchema = new Schema({
  id: { type: String, required: true, unique: true },
  studentId: { type: String, required: true, index: true },
  courseId: { type: String, required: true, index: true },
  date: { type: String, required: true, index: true },
  status: { type: String, enum: ['present', 'absent', 'late'], required: true },
  markedBy: { type: String, required: true },
  semester: { type: Number, required: true },
  remarks: { type: String },
});
AttendanceSchema.index({ studentId: 1, courseId: 1, date: 1 }, { unique: true });

const TimetableSchema = new Schema({
  id: { type: String, required: true, unique: true },
  courseId: { type: String, required: true, index: true },
  facultyId: { type: String, required: true, index: true },
  departmentId: { type: String, required: true, index: true },
  semester: { type: Number, required: true },
  classroom: { type: String, required: true },
  day: { type: String, required: true },
  startTime: { type: String, required: true },
  endTime: { type: String, required: true },
  color: { type: String, default: '#2563EB' },
});

const AssignmentSchema = new Schema({
  id: { type: String, required: true, unique: true },
  courseId: { type: String, required: true, index: true },
  facultyId: { type: String, required: true },
  title: { type: String, required: true },
  description: { type: String, required: true },
  deadline: { type: String, required: true },
  totalMarks: { type: Number, required: true },
  attachments: [{ name: String, url: String }],
  createdAt: { type: String, required: true },
});

const SubmissionSchema = new Schema({
  id: { type: String, required: true, unique: true },
  assignmentId: { type: String, required: true, index: true },
  studentId: { type: String, required: true, index: true },
  courseId: { type: String, required: true },
  files: [{ name: String, url: String }],
  notes: { type: String },
  submittedAt: { type: String, required: true },
  marks: { type: Number },
  feedback: { type: String },
  status: { type: String, required: true },
});

const ExaminationSchema = new Schema({
  id: { type: String, required: true, unique: true },
  courseId: { type: String, required: true, index: true },
  title: { type: String, required: true },
  examType: { type: String, required: true },
  date: { type: String, required: true },
  startTime: { type: String, required: true },
  room: { type: String, required: true },
  totalMarks: { type: Number, required: true },
  semester: { type: Number, required: true },
  published: { type: Boolean, default: false },
});

const ResultSchema = new Schema({
  id: { type: String, required: true, unique: true },
  examinationId: { type: String },
  studentId: { type: String, required: true, index: true },
  courseId: { type: String, required: true, index: true },
  obtainedMarks: { type: Number, required: true },
  totalMarks: { type: Number, required: true },
  grade: { type: String, required: true },
  gradePoints: { type: Number, required: true },
  semester: { type: Number, required: true },
  published: { type: Boolean, default: true },
  updatedAt: { type: String, required: true },
});

const FeeRecordSchema = new Schema({
  id: { type: String, required: true, unique: true },
  challanNumber: { type: String, required: true, unique: true },
  studentId: { type: String, required: true, index: true },
  feeType: { type: String, required: true },
  semester: { type: Number, required: true },
  totalAmount: { type: Number, required: true },
  concessionAmount: { type: Number, default: 0 },
  concessionReason: { type: String },
  paidAmount: { type: Number, default: 0 },
  remainingBalance: { type: Number, required: true },
  dueDate: { type: String, required: true },
  paymentStatus: { type: String, required: true },
  paymentHistory: [{ id: String, amount: Number, method: String, reference: String, paidAt: String, recordedBy: String }],
  createdAt: { type: String, required: true },
});

const LibraryBookSchema = new Schema({
  id: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  author: { type: String, required: true },
  isbn: { type: String, required: true, index: true },
  publisher: { type: String, default: '' },
  category: { type: String, required: true, index: true },
  publicationYear: { type: Number },
  totalCopies: { type: Number, required: true },
  availableCopies: { type: Number, required: true },
  shelfLocation: { type: String, default: '' },
});

const BookTransactionSchema = new Schema({
  id: { type: String, required: true, unique: true },
  studentId: { type: String, required: true, index: true },
  bookId: { type: String, required: true, index: true },
  issueDate: { type: String, required: true },
  dueDate: { type: String, required: true },
  returnDate: { type: String },
  status: { type: String, required: true },
});

const AnnouncementSchema = new Schema({
  id: { type: String, required: true, unique: true },
  title: { type: String, required: true },
  description: { type: String, required: true },
  audience: { type: String, required: true },
  departmentId: { type: String },
  priority: { type: String, default: 'normal' },
  createdBy: { type: String, required: true },
  createdByName: { type: String, required: true },
  date: { type: String, required: true },
});

const NotificationSchema = new Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  title: { type: String, required: true },
  message: { type: String, required: true },
  category: { type: String, required: true },
  read: { type: Boolean, default: false },
  createdAt: { type: String, required: true },
});

const AIConversationSchema = new Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  title: { type: String, required: true },
  subject: { type: String, default: 'General' },
  difficulty: { type: String, default: 'Intermediate' },
  messages: [{ id: String, role: String, content: String, mode: String, createdAt: String }],
  updatedAt: { type: String, required: true },
});

const AcademicSessionSchema = new Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  startDate: { type: String, required: true },
  endDate: { type: String, required: true },
  active: { type: Boolean, default: false },
});

const ActivityLogSchema = new Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  userName: { type: String, required: true },
  userRole: { type: String, required: true },
  action: { type: String, required: true },
  module: { type: String, required: true },
  timestamp: { type: String, required: true, index: true },
});

export const MongooseModels = {
  User: mongoose.models.User || mongoose.model('User', UserSchema),
  Student: mongoose.models.Student || mongoose.model('Student', StudentSchema),
  Faculty: mongoose.models.Faculty || mongoose.model('Faculty', FacultySchema),
  Department: mongoose.models.Department || mongoose.model('Department', DepartmentSchema),
  Course: mongoose.models.Course || mongoose.model('Course', CourseSchema),
  Enrollment: mongoose.models.Enrollment || mongoose.model('Enrollment', EnrollmentSchema),
  Attendance: mongoose.models.Attendance || mongoose.model('Attendance', AttendanceSchema),
  Timetable: mongoose.models.Timetable || mongoose.model('Timetable', TimetableSchema),
  Assignment: mongoose.models.Assignment || mongoose.model('Assignment', AssignmentSchema),
  Submission: mongoose.models.Submission || mongoose.model('Submission', SubmissionSchema),
  Examination: mongoose.models.Examination || mongoose.model('Examination', ExaminationSchema),
  Result: mongoose.models.Result || mongoose.model('Result', ResultSchema),
  FeeRecord: mongoose.models.FeeRecord || mongoose.model('FeeRecord', FeeRecordSchema),
  LibraryBook: mongoose.models.LibraryBook || mongoose.model('LibraryBook', LibraryBookSchema),
  BookTransaction: mongoose.models.BookTransaction || mongoose.model('BookTransaction', BookTransactionSchema),
  Announcement: mongoose.models.Announcement || mongoose.model('Announcement', AnnouncementSchema),
  Notification: mongoose.models.Notification || mongoose.model('Notification', NotificationSchema),
  AIConversation: mongoose.models.AIConversation || mongoose.model('AIConversation', AIConversationSchema),
  AcademicSession: mongoose.models.AcademicSession || mongoose.model('AcademicSession', AcademicSessionSchema),
  ActivityLog: mongoose.models.ActivityLog || mongoose.model('ActivityLog', ActivityLogSchema),
};
