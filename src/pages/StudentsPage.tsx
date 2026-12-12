import React, { useCallback, useEffect, useState } from 'react';
import {
  Download,
  Eye,
  FileSpreadsheet,
  IdCard,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { api, extractErrorMessage } from '../services/api';
import { EmptyState, LoadingRows, Modal, PageHeader, StatusText } from '../components/ui/Primitives';
import { exportToCsv, generateStudentIdCardPdf, parseCsvText } from '../utils/exportUtils';
import type { AcademicStatus, AttendanceRecord, Course, Department, FeeRecord, Result, Student } from '../types/campus';

interface EnrichedStudent extends Student {
  departmentName?: string;
  departmentCode?: string;
  attendancePercent?: number;
  cgpa?: number;
}

export default function StudentsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'super_admin' || user?.role === 'university_admin';

  const [students, setStudents] = useState<EnrichedStudent[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [semFilter, setSemFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<EnrichedStudent | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState('');

  const [detailStudent, setDetailStudent] = useState<{
    student: EnrichedStudent;
    enrolledCourses: Course[];
    attendanceHistory: AttendanceRecord[];
    results: Result[];
    fees: FeeRecord[];
  } | null>(null);

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    registrationNumber: '',
    departmentId: 'dept-cs',
    degreeProgram: 'BS Computer Science',
    semester: 1,
    academicStatus: 'active' as AcademicStatus,
    guardianName: '',
    guardianPhone: '',
    address: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [stuRes, deptRes, crsRes] = await Promise.all([
        api.get<{ students: EnrichedStudent[] }>('/students'),
        api.get<{ departments: Department[] }>('/departments'),
        api.get<{ courses: Course[] }>('/courses'),
      ]);
      setStudents(stuRes.data.students);
      setDepartments(deptRes.data.departments);
      setCourses(crsRes.data.courses);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = students.filter((s) => {
    const q = search.toLowerCase().trim();
    if (
      q &&
      !s.name.toLowerCase().includes(q) &&
      !s.registrationNumber.toLowerCase().includes(q) &&
      !(s.departmentName || '').toLowerCase().includes(q)
    ) {
      return false;
    }
    if (deptFilter !== 'all' && s.departmentId !== deptFilter) return false;
    if (semFilter !== 'all' && s.semester !== Number(semFilter)) return false;
    if (statusFilter !== 'all' && s.academicStatus !== statusFilter) return false;
    return true;
  });

  const openCreateModal = () => {
    setEditing(null);
    setForm({
      name: '',
      email: '',
      phone: '',
      registrationNumber: `NU-2026-CS-${String(students.length + 110).padStart(4, '0')}`,
      departmentId: departments[0]?.id || 'dept-cs',
      degreeProgram: departments[0]?.degreePrograms[0] || 'BS Computer Science',
      semester: 1,
      academicStatus: 'active',
      guardianName: '',
      guardianPhone: '',
      address: '',
    });
    setFormOpen(true);
  };

  const openEditModal = (s: EnrichedStudent) => {
    setEditing(s);
    setForm({
      name: s.name,
      email: s.email,
      phone: s.phone,
      registrationNumber: s.registrationNumber,
      departmentId: s.departmentId,
      degreeProgram: s.degreeProgram,
      semester: s.semester,
      academicStatus: s.academicStatus,
      guardianName: s.guardianName,
      guardianPhone: s.guardianPhone,
      address: s.address,
    });
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.put(`/students/${editing.id}`, form);
        toast.success('Student profile updated');
      } else {
        await api.post('/students', form);
        toast.success('Student enrolled successfully');
      }
      setFormOpen(false);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleDelete = async (s: EnrichedStudent) => {
    try {
      await api.delete(`/students/${s.id}`);
      toast.success(`Removed ${s.name}`);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleViewDetail = async (id: string) => {
    try {
      const res = await api.get(`/students/${id}`);
      setDetailStudent(res.data);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    const rows = parseCsvText(csvText);
    if (!rows.length) {
      toast.error('No valid CSV rows detected. Ensure header row is included.');
      return;
    }
    try {
      const res = await api.post<{ imported: number; skipped: string[] }>('/students/import', { students: rows });
      toast.success(`Imported ${res.data.imported} students${res.data.skipped.length ? ` (${res.data.skipped.length} skipped)` : ''}`);
      setImportOpen(false);
      setCsvText('');
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleAvatarUpload = async (file: File, studentId: string) => {
    const fd = new FormData();
    fd.append('file', file);
    try {
      const up = await api.post<{ file: { url: string } }>('/uploads', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      await api.put(`/students/${studentId}`, { avatarUrl: up.data.file.url });
      toast.success('Profile photo updated');
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Student Management"
        subtitle="Manage student enrollments, academic standing, ID credentials, and CSV batch records."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                exportToCsv(
                  'campus360_students',
                  filtered.map((s) => ({
                    RegistrationNo: s.registrationNumber,
                    Name: s.name,
                    Email: s.email,
                    Department: s.departmentCode,
                    Program: s.degreeProgram,
                    Semester: s.semester,
                    CGPA: s.cgpa ?? 0,
                    AttendancePercent: s.attendancePercent ?? 100,
                    Status: s.academicStatus,
                  }))
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>

            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => setImportOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  <span>Import CSV</span>
                </button>
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Student</span>
                </button>
              </>
            )}
          </div>
        }
      />

      {/* Filter Bar */}
      <div className="mb-5 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, reg #, department..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-xs outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
        >
          <option value="all">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
        <select
          value={semFilter}
          onChange={(e) => setSemFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
        >
          <option value="all">All Semesters</option>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <option key={n} value={n}>
              Semester {n}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="probation">Probation</option>
          <option value="graduated">Graduated</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      {loading ? (
        <LoadingRows rows={6} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No matching students"
          description="Try adjusting your department, semester, or search filter."
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold">Student</th>
                <th className="px-4 py-3 font-semibold">Registration #</th>
                <th className="px-4 py-3 font-semibold">Department / Program</th>
                <th className="px-4 py-3 font-semibold text-right">Sem</th>
                <th className="px-4 py-3 font-semibold text-right">CGPA</th>
                <th className="px-4 py-3 font-semibold text-right">Attendance</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={s.avatarUrl}
                        alt={s.name}
                        referrerPolicy="no-referrer"
                        className="h-8 w-8 rounded-full object-cover"
                      />
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">{s.name}</div>
                        <div className="text-[11px] text-slate-500">{s.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-700 tabular-nums dark:text-slate-300">
                    {s.registrationNumber}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800 dark:text-slate-200">{s.departmentCode}</div>
                    <div className="text-[11px] text-slate-500">{s.degreeProgram}</div>
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{s.semester}</td>
                  <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                    {(s.cgpa ?? 0).toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{s.attendancePercent ?? 100}%</td>
                  <td className="px-4 py-3">
                    <StatusText
                      tone={s.academicStatus === 'active' ? 'success' : s.academicStatus === 'probation' ? 'warning' : 'danger'}
                      label={s.academicStatus}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleViewDetail(s.id)}
                        title="View Student Profile"
                        className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => generateStudentIdCardPdf(s)}
                        title="Generate ID Card PDF"
                        className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                      >
                        <IdCard className="h-3.5 w-3.5" />
                      </button>
                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditModal(s)}
                            className="rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium hover:bg-slate-100 dark:border-slate-700"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(s)}
                            title="Delete student"
                            className="rounded-md border border-slate-200 p-1.5 text-rose-600 hover:bg-rose-50 dark:border-slate-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? `Edit Student · ${editing.registrationNumber}` : 'Enroll New Student'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium">Full Name</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Email</label>
            <input
              type="email"
              required
              disabled={Boolean(editing)}
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Registration Number</label>
            <input
              type="text"
              required
              disabled={Boolean(editing)}
              value={form.registrationNumber}
              onChange={(e) => setForm((f) => ({ ...f, registrationNumber: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Phone</label>
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Department</label>
            <select
              value={form.departmentId}
              onChange={(e) => {
                const dept = departments.find((d) => d.id === e.target.value);
                setForm((f) => ({
                  ...f,
                  departmentId: e.target.value,
                  degreeProgram: dept?.degreePrograms[0] || f.degreeProgram,
                }));
              }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Degree Program</label>
            <input
              type="text"
              required
              value={form.degreeProgram}
              onChange={(e) => setForm((f) => ({ ...f, degreeProgram: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Semester</label>
            <input
              type="number"
              min={1}
              max={12}
              value={form.semester}
              onChange={(e) => setForm((f) => ({ ...f, semester: Number(e.target.value) }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Academic Status</label>
            <select
              value={form.academicStatus}
              onChange={(e) => setForm((f) => ({ ...f, academicStatus: e.target.value as AcademicStatus }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="active">Active</option>
              <option value="probation">Probation</option>
              <option value="graduated">Graduated</option>
              <option value="suspended">Suspended</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Guardian Name</label>
            <input
              type="text"
              value={form.guardianName}
              onChange={(e) => setForm((f) => ({ ...f, guardianName: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Guardian Phone</label>
            <input
              type="text"
              value={form.guardianPhone}
              onChange={(e) => setForm((f) => ({ ...f, guardianPhone: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium">Residential Address</label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-700 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              {editing ? 'Save Changes' : 'Enroll Student'}
            </button>
          </div>
        </form>
      </Modal>

      {/* CSV Import Modal */}
      <Modal open={importOpen} onClose={() => setImportOpen(false)} title="Bulk Import Students via CSV">
        <form onSubmit={handleImportCsv} className="space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Paste CSV data with columns: <code className="font-mono">name,email,registrationNumber,departmentCode,degreeProgram,semester,phone</code>
          </p>
          <button
            type="button"
            onClick={() =>
              setCsvText(
                'name,email,registrationNumber,departmentCode,degreeProgram,semester,phone\nDaniel Kim,daniel.kim@campus360.edu,NU-2026-CS-0199,CSE,BS Computer Science,1,+1 617 555 0901'
              )
            }
            className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
          >
            Load Sample CSV Row
          </button>
          <textarea
            rows={6}
            required
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder="name,email,registrationNumber,departmentCode,degreeProgram,semester,phone"
            className="w-full rounded-lg border border-slate-300 p-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setImportOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs">
              Cancel
            </button>
            <button type="submit" className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white">
              Import Records
            </button>
          </div>
        </form>
      </Modal>

      {/* Detailed Student Profile Modal */}
      <Modal
        open={Boolean(detailStudent)}
        onClose={() => setDetailStudent(null)}
        title={detailStudent ? `Student Profile · ${detailStudent.student.name}` : ''}
        maxWidth="max-w-3xl"
      >
        {detailStudent && (
          <div className="space-y-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <img
                  src={detailStudent.student.avatarUrl}
                  alt={detailStudent.student.name}
                  referrerPolicy="no-referrer"
                  className="h-16 w-16 rounded-full border border-slate-200 object-cover"
                />
                <div>
                  <h3 className="font-display text-lg font-bold">{detailStudent.student.name}</h3>
                  <div className="font-mono text-xs text-slate-500">
                    {detailStudent.student.registrationNumber} · {detailStudent.student.degreeProgram} · Sem {detailStudent.student.semester}
                  </div>
                  <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    Guardian: {detailStudent.student.guardianName} ({detailStudent.student.guardianPhone})
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {isAdmin && (
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700">
                    <Upload className="h-3.5 w-3.5" />
                    <span>Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleAvatarUpload(f, detailStudent.student.id);
                      }}
                    />
                  </label>
                )}
                <button
                  type="button"
                  onClick={() => generateStudentIdCardPdf(detailStudent.student)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white dark:bg-blue-700"
                >
                  <IdCard className="h-3.5 w-3.5" />
                  <span>Print ID Card</span>
                </button>
              </div>
            </div>

            {detailStudent.results.length > 0 && (
              <div>
                <h4 className="mb-2 font-display text-sm font-semibold">Academic Performance</h4>
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={detailStudent.results.map((r) => ({
                        course: courses.find((c) => c.id === r.courseId)?.code || r.courseId,
                        marks: r.obtainedMarks,
                      }))}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="course" tick={{ fontSize: 11 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="marks" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 p-3.5 text-xs dark:border-slate-800">
                <div className="font-semibold">Enrolled Courses ({detailStudent.enrolledCourses.length})</div>
                <ul className="mt-2 space-y-1 text-slate-600 dark:text-slate-300">
                  {detailStudent.enrolledCourses.map((c) => (
                    <li key={c.id}>
                      <span className="font-mono font-semibold">{c.code}</span> · {c.title}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-lg border border-slate-200 p-3.5 text-xs dark:border-slate-800">
                <div className="font-semibold">Fee Records ({detailStudent.fees.length})</div>
                <ul className="mt-2 space-y-1 text-slate-600 dark:text-slate-300">
                  {detailStudent.fees.map((f) => (
                    <li key={f.id} className="flex justify-between">
                      <span>{f.challanNumber} ({f.feeType})</span>
                      <span className="font-mono font-semibold">${f.remainingBalance} due</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
