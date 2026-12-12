import React, { useCallback, useEffect, useState } from 'react';
import { Calendar, Download, Plus, Save, Trash2 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { api, extractErrorMessage } from '../services/api';
import { EmptyState, LoadingRows, Modal, PageHeader, StatusText } from '../components/ui/Primitives';
import { exportToCsv, generateTableReportPdf } from '../utils/exportUtils';
import type { AttendanceRecord, AttendanceStatus, Course, Department, Faculty, Student, TimetableSlot } from '../types/campus';

interface CourseSummary {
  courseId: string;
  courseCode: string;
  courseTitle: string;
  total: number;
  present: number;
  absent: number;
  late: number;
  percentage: number;
}

export function AttendancePage() {
  const { user } = useAuth();
  const canMark = user?.role === 'super_admin' || user?.role === 'university_admin' || user?.role === 'faculty';

  const [courses, setCourses] = useState<Course[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [summaries, setSummaries] = useState<CourseSummary[]>([]);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [selectedDate, setSelectedDate] = useState('2026-12-12');
  const [rosterStatuses, setRosterStatuses] = useState<Record<string, AttendanceStatus>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadAttendance = useCallback(async () => {
    setLoading(true);
    try {
      const [crsRes, stuRes, attRes] = await Promise.all([
        api.get<{ courses: Course[] }>('/courses'),
        api.get<{ students: Student[] }>('/students'),
        api.get<{ attendance: AttendanceRecord[]; courseSummaries: CourseSummary[] }>('/attendance', {
          params: selectedCourse ? { courseId: selectedCourse } : undefined,
        }),
      ]);
      setCourses(crsRes.data.courses);
      setStudents(stuRes.data.students);
      setAttendance(attRes.data.attendance);
      setSummaries(attRes.data.courseSummaries);
      if (!selectedCourse && crsRes.data.courses.length > 0 && canMark) {
        setSelectedCourse(crsRes.data.courses[0].id);
      }
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [selectedCourse, canMark]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  // Populate roster statuses for selected course & date
  useEffect(() => {
    if (!canMark || !selectedCourse) return;
    const map: Record<string, AttendanceStatus> = {};
    for (const s of students) {
      const existing = attendance.find(
        (a) => a.studentId === s.id && a.courseId === selectedCourse && a.date === selectedDate
      );
      map[s.id] = existing?.status || 'present';
    }
    setRosterStatuses(map);
  }, [canMark, selectedCourse, selectedDate, students, attendance]);

  const handleSaveAttendance = async () => {
    if (!selectedCourse) return;
    setSaving(true);
    try {
      const entries = students.map((s) => ({
        studentId: s.id,
        status: rosterStatuses[s.id] || 'present',
      }));
      await api.post('/attendance/mark', { courseId: selectedCourse, date: selectedDate, entries });
      toast.success('Attendance saved for ' + selectedDate);
      loadAttendance();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const overallTotal = summaries.reduce((s, c) => s + c.total, 0);
  const overallPresent = summaries.reduce((s, c) => s + c.present + c.late, 0);
  const overallPct = overallTotal > 0 ? Math.round((overallPresent / overallTotal) * 100) : 100;

  return (
    <div>
      <PageHeader
        title="Attendance Management"
        subtitle={
          canMark
            ? 'Record lecture attendance by course and date with automatic percentage tracking.'
            : `Overall Attendance: ${overallPct}% across ${summaries.length} enrolled courses`
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                exportToCsv(
                  'campus360_attendance',
                  summaries.map((s) => ({
                    CourseCode: s.courseCode,
                    CourseTitle: s.courseTitle,
                    ClassesRecorded: s.total,
                    Present: s.present,
                    Late: s.late,
                    Absent: s.absent,
                    AttendancePercent: `${s.percentage}%`,
                  }))
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={() =>
                generateTableReportPdf(
                  'Attendance Summary Report',
                  ['Course', 'Title', 'Recorded', 'Present', 'Absent', 'Rate'],
                  summaries.map((s) => [s.courseCode, s.courseTitle, s.total, s.present + s.late, s.absent, `${s.percentage}%`])
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 dark:bg-blue-700"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export PDF</span>
            </button>
          </div>
        }
      />

      {/* Subject-wise chart + summaries */}
      {summaries.length > 0 && (
        <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-4 font-display text-base font-semibold">Subject-Wise Attendance Rate (%)</h2>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summaries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="courseCode" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="percentage" name="Attendance %" fill="#1D4ED8" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 font-display text-base font-semibold">Course Attendance Summary</h2>
            <div className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
              {summaries.map((s) => (
                <div key={s.courseId} className="flex items-center justify-between py-2.5">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {s.courseCode} · {s.courseTitle}
                    </div>
                    <div className="text-slate-500">
                      Present: {s.present} · Late: {s.late} · Absent: {s.absent} (of {s.total})
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-sm font-bold tabular-nums">{s.percentage}%</div>
                    <StatusText
                      tone={s.percentage >= 75 ? 'success' : 'danger'}
                      label={s.percentage >= 75 ? 'Eligible' : 'Low Warning'}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Faculty/Admin Marking Console */}
      {canMark && (
        <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={selectedCourse}
                onChange={(e) => setSelectedCourse(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-950"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} · {c.title}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <button
              type="button"
              disabled={saving || !selectedCourse}
              onClick={handleSaveAttendance}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Saving...' : 'Save Attendance'}</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Student</th>
                  <th className="px-4 py-2.5 font-semibold">Reg No</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {students.map((st) => (
                  <tr key={st.id}>
                    <td className="px-4 py-2.5 font-medium">{st.name}</td>
                    <td className="px-4 py-2.5 font-mono text-slate-500">{st.registrationNumber}</td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
                        {(['present', 'late', 'absent'] as AttendanceStatus[]).map((status) => (
                          <button
                            key={status}
                            type="button"
                            onClick={() => setRosterStatuses((prev) => ({ ...prev, [st.id]: status }))}
                            className={`rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize transition-colors ${
                              rosterStatuses[st.id] === status
                                ? status === 'present'
                                  ? 'bg-emerald-600 text-white'
                                  : status === 'late'
                                  ? 'bg-amber-600 text-white'
                                  : 'bg-rose-600 text-white'
                                : 'text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {status}
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Attendance History */}
      {loading ? (
        <LoadingRows rows={5} />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-200 px-4 py-3 text-xs font-semibold dark:border-slate-800">
            Recorded Attendance Log ({attendance.length} entries)
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Date</th>
                <th className="px-4 py-2.5 font-semibold">Course</th>
                <th className="px-4 py-2.5 font-semibold">Student</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {attendance.slice(0, 30).map((a) => {
                const crs = courses.find((c) => c.id === a.courseId);
                const stu = students.find((s) => s.id === a.studentId);
                return (
                  <tr key={a.id}>
                    <td className="px-4 py-2 font-mono tabular-nums">{a.date}</td>
                    <td className="px-4 py-2 font-medium">{crs?.code || a.courseId}</td>
                    <td className="px-4 py-2">{stu?.name || a.studentId}</td>
                    <td className="px-4 py-2">
                      <StatusText
                        tone={a.status === 'present' ? 'success' : a.status === 'late' ? 'warning' : 'danger'}
                        label={a.status}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

interface EnrichedSlot extends TimetableSlot {
  courseCode?: string;
  courseTitle?: string;
  facultyName?: string;
  departmentCode?: string;
}

const DAYS: TimetableSlot['day'][] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function TimetablePage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'super_admin' || user?.role === 'university_admin';

  const [slots, setSlots] = useState<EnrichedSlot[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [faculty, setFaculty] = useState<Faculty[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [viewMode, setViewMode] = useState<'weekly' | 'daily' | 'monthly'>('weekly');
  const [selectedDay, setSelectedDay] = useState<TimetableSlot['day']>('Monday');
  const [deptFilter, setDeptFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    courseId: '',
    facultyId: '',
    classroom: 'Gates Hall 201',
    day: 'Monday' as TimetableSlot['day'],
    startTime: '09:00',
    endTime: '10:30',
    color: '#1E40AF',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [tRes, cRes, fRes, dRes] = await Promise.all([
        api.get<{ timetables: EnrichedSlot[] }>('/timetables'),
        api.get<{ courses: Course[] }>('/courses'),
        api.get<{ faculty: Faculty[] }>('/faculty'),
        api.get<{ departments: Department[] }>('/departments'),
      ]);
      setSlots(tRes.data.timetables);
      setCourses(cRes.data.courses);
      setFaculty(fRes.data.faculty);
      setDepartments(dRes.data.departments);
      if (cRes.data.courses[0] && !form.courseId) {
        setForm((prev) => ({
          ...prev,
          courseId: cRes.data.courses[0].id,
          facultyId: cRes.data.courses[0].instructorId || fRes.data.faculty[0]?.id || '',
        }));
      }
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [form.courseId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = slots.filter((s) => deptFilter === 'all' || s.departmentId === deptFilter);

  const handleCreateSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/timetables', form);
      toast.success('Class slot scheduled with zero conflicts');
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleDeleteSlot = async (id: string) => {
    try {
      await api.delete(`/timetables/${id}`);
      toast.success('Schedule slot removed');
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Timetable & Academic Scheduling"
        subtitle="Automated room and faculty conflict detection across weekly, daily, and monthly views."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                generateTableReportPdf(
                  'Weekly University Timetable',
                  ['Day', 'Time', 'Course', 'Instructor', 'Classroom'],
                  filtered.map((s) => [s.day, `${s.startTime}-${s.endTime}`, `${s.courseCode} ${s.courseTitle}`, s.facultyName || '', s.classroom])
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export PDF</span>
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Class Slot</span>
              </button>
            )}
          </div>
        }
      />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          {(['weekly', 'daily', 'monthly'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setViewMode(m)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize ${
                viewMode === m ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {m} View
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {viewMode === 'daily' && (
            <select
              value={selectedDay}
              onChange={(e) => setSelectedDay(e.target.value as TimetableSlot['day'])}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          )}
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="all">All Departments</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
      </div>

      {loading ? (
        <LoadingRows rows={5} />
      ) : viewMode === 'weekly' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {DAYS.map((day) => {
            const daySlots = filtered.filter((s) => s.day === day).sort((a, b) => a.startTime.localeCompare(b.startTime));
            return (
              <div key={day} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <h3 className="border-b border-slate-100 pb-2 font-display text-sm font-bold dark:border-slate-800">{day}</h3>
                <div className="mt-3 space-y-2.5">
                  {daySlots.length === 0 ? (
                    <p className="text-xs text-slate-400">No classes scheduled.</p>
                  ) : (
                    daySlots.map((slot) => (
                      <div key={slot.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-blue-700 dark:text-blue-400">
                            {slot.startTime}–{slot.endTime}
                          </span>
                          {isAdmin && (
                            <button type="button" onClick={() => handleDeleteSlot(slot.id)} className="text-slate-400 hover:text-rose-600">
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                        <div className="mt-1 font-semibold text-slate-900 dark:text-white">
                          {slot.courseCode} · {slot.courseTitle}
                        </div>
                        <div className="mt-1 text-slate-500">
                          {slot.classroom} · {slot.facultyName}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : viewMode === 'daily' ? (
        <div className="space-y-3">
          {filtered
            .filter((s) => s.day === selectedDay)
            .sort((a, b) => a.startTime.localeCompare(b.startTime))
            .map((slot) => (
              <div key={slot.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
                <div>
                  <div className="font-mono font-semibold text-blue-700 dark:text-blue-400">
                    {slot.day} · {slot.startTime} – {slot.endTime}
                  </div>
                  <div className="mt-1 font-display text-sm font-bold">{slot.courseCode} · {slot.courseTitle}</div>
                  <div className="mt-0.5 text-slate-500">{slot.classroom} · {slot.facultyName}</div>
                </div>
                {isAdmin && (
                  <button type="button" onClick={() => handleDeleteSlot(slot.id)} className="rounded-lg border border-slate-200 p-2 text-rose-600 dark:border-slate-700">
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          {filtered.filter((s) => s.day === selectedDay).length === 0 && (
            <EmptyState title={`No classes on ${selectedDay}`} description="Select another day or add a schedule slot." />
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center gap-2 text-sm font-semibold">
            <Calendar className="h-4 w-4 text-blue-700" />
            <span>December 2026 Academic Calendar</span>
          </div>
          <div className="grid grid-cols-7 gap-2 text-center text-xs">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1 font-semibold text-slate-500">{d}</div>
            ))}
            {Array.from({ length: 31 }).map((_, idx) => {
              const dayNum = idx + 1;
              const weekdayIdx = (dayNum + 1) % 7; // Dec 1 2026 is Tuesday (index 2)
              const weekdayName = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][weekdayIdx];
              const count = filtered.filter((s) => s.day === weekdayName).length;
              return (
                <div key={dayNum} className="min-h-[64px] rounded-lg border border-slate-200 p-2 text-left dark:border-slate-800">
                  <div className="font-mono text-[11px] font-semibold">{dayNum}</div>
                  {count > 0 && (
                    <div className="mt-1 text-[10px] font-medium text-blue-700 dark:text-blue-400">
                      {count} lectures
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Schedule Class Slot (Conflict Checked)">
        <form onSubmit={handleCreateSlot} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Course</label>
              <select
                value={form.courseId}
                onChange={(e) => {
                  const crs = courses.find((c) => c.id === e.target.value);
                  setForm((f) => ({ ...f, courseId: e.target.value, facultyId: crs?.instructorId || f.facultyId }));
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              >
                {courses.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.title}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Instructor</label>
              <select value={form.facultyId} onChange={(e) => setForm((f) => ({ ...f, facultyId: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
                {faculty.map((fac) => <option key={fac.id} value={fac.id}>{fac.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Day</label>
              <select value={form.day} onChange={(e) => setForm((f) => ({ ...f, day: e.target.value as TimetableSlot['day'] }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
                {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Classroom</label>
              <input type="text" required value={form.classroom} onChange={(e) => setForm((f) => ({ ...f, classroom: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Start Time</label>
              <input type="time" required value={form.startTime} onChange={(e) => setForm((f) => ({ ...f, startTime: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">End Time</label>
              <input type="time" required value={form.endTime} onChange={(e) => setForm((f) => ({ ...f, endTime: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white">Verify & Schedule</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
