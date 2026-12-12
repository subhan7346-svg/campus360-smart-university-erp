import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  CreditCard,
  FileText,
  GraduationCap,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api, extractErrorMessage } from '../services/api';
import { LoadingRows, PageHeader, StatCard, StatusText } from '../components/ui/Primitives';
import type { ActivityLog, Announcement, Department, Student } from '../types/campus';

interface DashboardPayload {
  stats: {
    totalStudents: number;
    totalFaculty: number;
    totalDepartments: number;
    totalCourses: number;
    totalEnrollments: number;
    activeSession: string;
    avgAttendance: number;
    totalFeesExpected: number;
    totalFeesCollected: number;
    totalFeesPending: number;
    totalLibraryBooks: number;
    totalUsers: number;
  };
  deptDistribution: { name: string; fullName: string; students: number; courses: number; faculty: number }[];
  attendanceTrend: { date: string; rate: number }[];
  feeBreakdown: { status: string; amount: number }[];
  recentStudents: Student[];
  recentAnnouncements: Announcement[];
  recentLogs: ActivityLog[];
  studentOverview: {
    student: Student;
    department?: Department;
    cgpa: number;
    attendancePercent: number;
    enrolledCoursesCount: number;
    pendingAssignments: { id: string; title: string; deadline: string; courseId: string }[];
    upcomingClasses: { id: string; courseCode: string; courseTitle: string; day: string; startTime: string; endTime: string; classroom: string }[];
    upcomingExams: { id: string; courseCode: string; title: string; date: string; startTime: string; room: string }[];
    feeBalance: number;
    resultsChart: { course: string; marks: number; gradePoints: number }[];
  } | null;
  facultyOverview: {
    faculty: { employeeId: string; designation: string; officeHours: string };
    department?: Department;
    assignedCourses: { id: string; code: string; title: string; creditHours: number; semester: number }[];
    totalStudents: number;
    pendingReviewsCount: number;
    todaySchedule: { id: string; courseCode: string; courseTitle: string; day: string; startTime: string; endTime: string; classroom: string }[];
    coursePerformance: { courseCode: string; avgScore: number; attendanceRate: number; enrolled: number }[];
  } | null;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [semesterFilter, setSemesterFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [dashRes, deptRes] = await Promise.all([
        api.get<DashboardPayload>('/dashboard', {
          params: { departmentId: departmentFilter, semester: semesterFilter },
        }),
        api.get<{ departments: Department[] }>('/departments'),
      ]);
      setData(dashRes.data);
      setDepartments(deptRes.data.departments);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [departmentFilter, semesterFilter]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (!user) return null;
  if (loading && !data) return <LoadingRows rows={6} />;
  if (error && !data) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200">
        {error}
      </div>
    );
  }
  if (!data) return null;

  // STUDENT DASHBOARD
  if (user.role === 'student' && data.studentOverview) {
    const ov = data.studentOverview;
    return (
      <div>
        <PageHeader
          title={`Welcome back, ${user.name}`}
          subtitle={`${ov.student.registrationNumber} · ${ov.department?.name || ''} · ${ov.student.degreeProgram} · Semester ${ov.student.semester}`}
          actions={
            <Link
              to="/ai-assistant"
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>AI Study Assistant</span>
            </Link>
          }
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Cumulative GPA" value={ov.cgpa.toFixed(2)} meta="Scale 4.00 · Published Results" />
          <StatCard
            label="Attendance Rate"
            value={`${ov.attendancePercent}%`}
            meta={ov.attendancePercent < 75 ? 'Below 75% threshold' : 'Good academic standing'}
          />
          <StatCard label="Enrolled Courses" value={ov.enrolledCoursesCount} meta={data.stats.activeSession} />
          <StatCard
            label="Outstanding Fees"
            value={`$${ov.feeBalance.toLocaleString()}`}
            meta={ov.feeBalance === 0 ? 'All challans cleared' : 'Pending fee balance'}
          />
        </div>

        {/* Quick Actions */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: 'View Attendance', to: '/attendance', icon: ClipboardCheck },
            { label: 'View Results', to: '/examinations', icon: GraduationCap },
            { label: 'My Courses', to: '/courses', icon: BookOpen },
            { label: 'Submit Assignment', to: '/assignments', icon: FileText },
            { label: 'View Timetable', to: '/timetable', icon: CalendarDays },
            { label: 'Fee Records', to: '/fees', icon: CreditCard },
          ].map((act) => {
            const Icon = act.icon;
            return (
              <Link
                key={act.to}
                to={act.to}
                className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5 text-xs font-semibold text-slate-800 transition-colors hover:border-blue-600 hover:text-blue-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
              >
                <Icon className="h-4 w-4 text-blue-700 dark:text-blue-400 shrink-0" />
                <span className="truncate">{act.label}</span>
              </Link>
            );
          })}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-base font-semibold">Subject Performance</h2>
              <Link to="/ai-analyzer" className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400">
                Open AI Analyzer
              </Link>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ov.resultsChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="course" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="marks" name="Marks (%)" fill="#1D4ED8" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-base font-semibold">Pending Assignments & Upcoming Exams</h2>
            <div className="mt-4 space-y-3">
              {ov.pendingAssignments.length === 0 ? (
                <p className="text-xs text-slate-500">All course assignments are submitted.</p>
              ) : (
                ov.pendingAssignments.map((a) => (
                  <div key={a.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">{a.title}</div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-500">Due {a.deadline.slice(0, 10)}</div>
                    </div>
                    <Link to="/assignments" className="font-semibold text-blue-700 hover:underline dark:text-blue-400">
                      Submit
                    </Link>
                  </div>
                ))
              )}

              <div className="border-t border-slate-200 pt-3 dark:border-slate-800">
                <div className="mb-2 text-xs font-semibold text-slate-500">Upcoming Examinations</div>
                {ov.upcomingExams.slice(0, 3).map((ex) => (
                  <div key={ex.id} className="flex items-center justify-between py-1.5 text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {ex.courseCode} · {ex.title}
                    </span>
                    <span className="font-mono text-slate-500 tabular-nums">{ex.date}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Announcements & Timetable preview */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-base font-semibold">Weekly Schedule Snapshot</h2>
            <div className="mt-3 divide-y divide-slate-200 dark:divide-slate-800">
              {ov.upcomingClasses.slice(0, 4).map((c) => (
                <div key={c.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {c.courseCode} · {c.courseTitle}
                    </div>
                    <div className="text-slate-500">{c.classroom}</div>
                  </div>
                  <div className="text-right font-mono text-slate-700 tabular-nums dark:text-slate-300">
                    <div>{c.day}</div>
                    <div>
                      {c.startTime}–{c.endTime}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold">Recent Announcements</h2>
              <Link to="/announcements" className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400">
                View all
              </Link>
            </div>
            <div className="mt-3 space-y-3">
              {data.recentAnnouncements.map((ann) => (
                <div key={ann.id} className="border-b border-slate-100 pb-3 last:border-b-0 dark:border-slate-800">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white">{ann.title}</div>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">{ann.description}</p>
                  <div className="mt-1 text-[11px] text-slate-400">
                    {ann.createdByName} · {ann.date.slice(0, 10)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // FACULTY DASHBOARD
  if (user.role === 'faculty' && data.facultyOverview) {
    const fv = data.facultyOverview;
    return (
      <div>
        <PageHeader
          title={`Welcome, ${user.name}`}
          subtitle={`${fv.faculty.employeeId} · ${fv.faculty.designation} · ${fv.department?.name || ''}`}
          actions={
            <Link
              to="/attendance"
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              <span>Mark Attendance</span>
            </Link>
          }
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Assigned Courses" value={fv.assignedCourses.length} meta={data.stats.activeSession} />
          <StatCard label="Enrolled Students" value={fv.totalStudents} meta="Across your active sections" />
          <StatCard label="Pending Assignment Reviews" value={fv.pendingReviewsCount} meta="Awaiting grading & feedback" />
          <StatCard label="Scheduled Lectures" value={fv.todaySchedule.length} meta={fv.faculty.officeHours} />
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            { label: 'Mark Attendance', to: '/attendance' },
            { label: 'Manage Courses', to: '/courses' },
            { label: 'Create Assignment', to: '/assignments' },
            { label: 'Enter Results', to: '/examinations' },
            { label: 'Performance Analyzer', to: '/ai-analyzer' },
          ].map((a) => (
            <Link
              key={a.to}
              to={a.to}
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3.5 text-xs font-semibold text-slate-800 hover:border-blue-600 hover:text-blue-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
            >
              <span>{a.label}</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
            </Link>
          ))}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-4 font-display text-base font-semibold">Course Score & Attendance Overview</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={fv.coursePerformance}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="courseCode" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="avgScore" name="Avg Marks (%)" fill="#1D4ED8" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="attendanceRate" name="Attendance (%)" fill="#6366F1" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-base font-semibold">Weekly Teaching Schedule</h2>
            <div className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
              {fv.todaySchedule.map((s) => (
                <div key={s.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {s.courseCode} · {s.courseTitle}
                    </div>
                    <div className="text-slate-500">{s.classroom}</div>
                  </div>
                  <div className="text-right font-mono text-slate-600 tabular-nums dark:text-slate-300">
                    <div>{s.day}</div>
                    <div>
                      {s.startTime}–{s.endTime}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // SUPER ADMIN & UNIVERSITY ADMIN DASHBOARD
  return (
    <div>
      <PageHeader
        title={user.role === 'super_admin' ? 'Executive Platform Overview' : 'University Operations Dashboard'}
        subtitle={`Active Academic Session: ${data.stats.activeSession} · Real-time institutional metrics`}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="all">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code} · {d.name}
                </option>
              ))}
            </select>
            <select
              value={semesterFilter}
              onChange={(e) => setSemesterFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="all">All Semesters</option>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={s}>
                  Semester {s}
                </option>
              ))}
            </select>
            <Link
              to="/students"
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
            >
              <Users className="h-3.5 w-3.5" />
              <span>Manage Students</span>
            </Link>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Students"
          value={data.stats.totalStudents}
          meta={`${data.stats.totalEnrollments} active course enrollments`}
        />
        <StatCard
          label="Faculty & Departments"
          value={`${data.stats.totalFaculty} / ${data.stats.totalDepartments}`}
          meta={`${data.stats.totalCourses} active catalog courses`}
        />
        <StatCard
          label="Campus Attendance Avg"
          value={`${data.stats.avgAttendance}%`}
          meta="Calculated across recorded lectures"
        />
        <StatCard
          label="Fee Collection"
          value={`$${data.stats.totalFeesCollected.toLocaleString()}`}
          meta={`$${data.stats.totalFeesPending.toLocaleString()} remaining balance`}
        />
      </div>

      {/* Charts Row */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 font-display text-base font-semibold">Department Distribution</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.deptDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="students" name="Students" fill="#1D4ED8" radius={[6, 6, 0, 0]} />
                <Bar dataKey="courses" name="Courses" fill="#6366F1" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 font-display text-base font-semibold">Session Attendance Trend (%)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.attendanceTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                <YAxis domain={[50, 100]} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Area type="monotone" dataKey="rate" name="Attendance %" stroke="#1D4ED8" fill="#DBEAFE" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Fee Breakdown + Recent Students + Audit Log */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold">Fee Ledger Breakdown</h2>
            <Link to="/fees" className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400">
              Ledger
            </Link>
          </div>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.feeBreakdown} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis dataKey="status" type="category" width={92} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="amount" name="Amount ($)" fill="#0F172A" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold">Recent Student Records</h2>
            <Link to="/students" className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400">
              All
            </Link>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.recentStudents.map((s) => (
              <div key={s.id} className="flex items-center justify-between py-2.5 text-xs">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">{s.name}</div>
                  <div className="font-mono text-[11px] text-slate-500">
                    {s.registrationNumber} · Sem {s.semester}
                  </div>
                </div>
                <StatusText
                  tone={s.academicStatus === 'active' ? 'success' : 'warning'}
                  label={s.academicStatus}
                />
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold">Audit & Activity Feed</h2>
            <Link to="/settings" className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400">
              Settings
            </Link>
          </div>
          <div className="space-y-3">
            {data.recentLogs.slice(0, 5).map((log) => (
              <div key={log.id} className="border-b border-slate-100 pb-2.5 last:border-b-0 dark:border-slate-800">
                <div className="text-xs font-medium text-slate-800 dark:text-slate-200">{log.action}</div>
                <div className="mt-0.5 text-[11px] text-slate-500">
                  {log.userName} · {log.module} · {new Date(log.timestamp).toLocaleDateString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
