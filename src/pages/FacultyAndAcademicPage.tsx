import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, Download, Eye, Plus, Search, Trash2, Upload } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { api, extractErrorMessage } from '../services/api';
import { EmptyState, LoadingRows, Modal, PageHeader, StatusText } from '../components/ui/Primitives';
import { exportToCsv } from '../utils/exportUtils';
import type { Course, Department, Faculty, Student } from '../types/campus';

interface EnrichedFaculty extends Faculty {
  departmentName?: string;
  departmentCode?: string;
  assignedCourses?: Course[];
  totalCreditHours?: number;
}

interface EnrichedDepartment extends Department {
  studentCount?: number;
  facultyCount?: number;
  courseCount?: number;
}

interface EnrichedCourse extends Course {
  departmentName?: string;
  departmentCode?: string;
  instructorName?: string;
  enrolledCount?: number;
}

export function FacultyPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'super_admin' || user?.role === 'university_admin';

  const [faculty, setFaculty] = useState<EnrichedFaculty[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<EnrichedFaculty | null>(null);
  const [selectedProfile, setSelectedProfile] = useState<EnrichedFaculty | null>(null);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    employeeId: '',
    departmentId: 'dept-cs',
    designation: 'Assistant Professor',
    qualification: 'Ph.D.',
    officeHours: 'Mon & Wed 14:00 - 16:00',
    assignedCourseIds: [] as string[],
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [facRes, deptRes, crsRes] = await Promise.all([
        api.get<{ faculty: EnrichedFaculty[] }>('/faculty'),
        api.get<{ departments: Department[] }>('/departments'),
        api.get<{ courses: Course[] }>('/courses'),
      ]);
      setFaculty(facRes.data.faculty);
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

  const filtered = faculty.filter((f) => {
    const q = search.toLowerCase().trim();
    if (q && !f.name.toLowerCase().includes(q) && !f.employeeId.toLowerCase().includes(q)) return false;
    if (deptFilter !== 'all' && f.departmentId !== deptFilter) return false;
    return true;
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.put(`/faculty/${editing.id}`, form);
        toast.success('Faculty profile updated');
      } else {
        await api.post('/faculty', form);
        toast.success('Faculty member added');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/faculty/${id}`);
      toast.success('Faculty member removed');
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Faculty Management"
        subtitle="Manage teaching staff, course workloads, office hours, and academic credentials."
        actions={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                exportToCsv(
                  'campus360_faculty',
                  filtered.map((f) => ({
                    EmployeeID: f.employeeId,
                    Name: f.name,
                    Department: f.departmentCode,
                    Designation: f.designation,
                    Qualification: f.qualification,
                    CreditHours: f.totalCreditHours || 0,
                    Status: f.employmentStatus,
                  }))
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setForm({
                    name: '',
                    email: '',
                    phone: '',
                    employeeId: `FAC-2026-${String(faculty.length + 45).padStart(3, '0')}`,
                    departmentId: departments[0]?.id || 'dept-cs',
                    designation: 'Assistant Professor',
                    qualification: 'Ph.D.',
                    officeHours: 'Mon & Wed 14:00 - 16:00',
                    assignedCourseIds: [],
                  });
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Faculty</span>
              </button>
            )}
          </div>
        }
      />

      <div className="mb-5 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search faculty name or employee ID..."
            className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
        >
          <option value="all">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingRows rows={5} />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((f) => (
            <div key={f.id} className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <img src={f.avatarUrl} alt={f.name} referrerPolicy="no-referrer" className="h-12 w-12 rounded-full object-cover" />
                  <div>
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">{f.name}</h3>
                    <div className="text-xs text-slate-500">
                      {f.designation} · {f.departmentCode}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-slate-400">{f.employeeId}</div>
                  </div>
                </div>
                <StatusText tone={f.employmentStatus === 'active' ? 'success' : 'warning'} label={f.employmentStatus} />
              </div>

              <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
                <div>Qualification: {f.qualification}</div>
                <div>Office Hours: {f.officeHours}</div>
                <div>
                  Workload: <span className="font-mono font-semibold">{f.assignedCourses?.length || 0}</span> courses ({f.totalCreditHours || 0} credit hrs)
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setSelectedProfile(f)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>View Workload</span>
                </button>
                {isAdmin && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(f);
                        setForm({
                          name: f.name,
                          email: f.email,
                          phone: f.phone,
                          employeeId: f.employeeId,
                          departmentId: f.departmentId,
                          designation: f.designation,
                          qualification: f.qualification,
                          officeHours: f.officeHours,
                          assignedCourseIds: f.assignedCourseIds,
                        });
                        setModalOpen(true);
                      }}
                      className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium dark:border-slate-700"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(f.id)}
                      className="rounded-md border border-slate-200 p-1.5 text-rose-600 dark:border-slate-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Faculty Member' : 'Add Faculty Member'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Name</label>
              <input type="text" required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Email</label>
              <input type="email" required disabled={Boolean(editing)} value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Employee ID</label>
              <input type="text" required disabled={Boolean(editing)} value={form.employeeId} onChange={(e) => setForm((f) => ({ ...f, employeeId: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Department</label>
              <select value={form.departmentId} onChange={(e) => setForm((f) => ({ ...f, departmentId: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Designation</label>
              <input type="text" required value={form.designation} onChange={(e) => setForm((f) => ({ ...f, designation: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Qualification</label>
              <input type="text" required value={form.qualification} onChange={(e) => setForm((f) => ({ ...f, qualification: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Office Hours</label>
              <input type="text" value={form.officeHours} onChange={(e) => setForm((f) => ({ ...f, officeHours: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Assigned Courses</label>
              <div className="max-h-32 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 p-2.5 text-xs dark:border-slate-800">
                {courses.map((c) => (
                  <label key={c.id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={form.assignedCourseIds.includes(c.id)}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          assignedCourseIds: e.target.checked
                            ? [...f.assignedCourseIds, c.id]
                            : f.assignedCourseIds.filter((id) => id !== c.id),
                        }))
                      }
                    />
                    <span>{c.code} · {c.title}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white">Save Faculty</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(selectedProfile)} onClose={() => setSelectedProfile(null)} title={selectedProfile ? `Faculty Workload · ${selectedProfile.name}` : ''}>
        {selectedProfile && (
          <div className="space-y-4 text-xs">
            <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
              <div><span className="text-slate-500">Email:</span> {selectedProfile.email}</div>
              <div className="mt-1"><span className="text-slate-500">Joining Date:</span> {selectedProfile.joiningDate}</div>
              <div className="mt-1"><span className="text-slate-500">Office Hours:</span> {selectedProfile.officeHours}</div>
            </div>
            <div>
              <div className="mb-2 font-semibold">Assigned Courses ({selectedProfile.totalCreditHours || 0} Total Credits)</div>
              {(selectedProfile.assignedCourses || []).map((c) => (
                <div key={c.id} className="flex items-center justify-between border-b border-slate-100 py-2 dark:border-slate-800">
                  <span><strong className="font-mono">{c.code}</strong> · {c.title}</span>
                  <span className="font-mono text-slate-500">{c.creditHours} Cr</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export function DepartmentsPage() {
  const [departments, setDepartments] = useState<EnrichedDepartment[]>([]);
  const [faculty, setFaculty] = useState<Faculty[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<EnrichedDepartment | null>(null);
  const [form, setForm] = useState({
    name: '',
    code: '',
    headOfDepartmentId: '',
    degreeProgramsText: '',
    description: '',
    establishedYear: 2026,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [dRes, fRes] = await Promise.all([
        api.get<{ departments: EnrichedDepartment[] }>('/departments'),
        api.get<{ faculty: Faculty[] }>('/faculty'),
      ]);
      setDepartments(dRes.data.departments);
      setFaculty(fRes.data.faculty);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: form.name,
      code: form.code,
      headOfDepartmentId: form.headOfDepartmentId || undefined,
      degreePrograms: form.degreeProgramsText.split(',').map((s) => s.trim()).filter(Boolean),
      description: form.description,
      establishedYear: Number(form.establishedYear) || 2026,
    };
    try {
      if (editing) {
        await api.put(`/departments/${editing.id}`, payload);
        toast.success('Department updated');
      } else {
        await api.post('/departments', payload);
        toast.success('Department created');
      }
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/departments/${id}`);
      toast.success('Department deleted');
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Departments & Degree Programs"
        subtitle="Configure academic faculties, department heads, and accredited degree tracks."
        actions={
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setForm({ name: '', code: '', headOfDepartmentId: '', degreeProgramsText: 'BS Computer Science', description: '', establishedYear: 2026 });
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Department</span>
          </button>
        }
      />

      {loading ? (
        <LoadingRows rows={4} />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {departments.map((d) => (
            <div key={d.id} className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">
                    {d.code} · Est. {d.establishedYear}
                  </div>
                  <h3 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">{d.name}</h3>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(d);
                      setForm({
                        name: d.name,
                        code: d.code,
                        headOfDepartmentId: d.headOfDepartmentId || '',
                        degreeProgramsText: d.degreePrograms.join(', '),
                        description: d.description,
                        establishedYear: d.establishedYear,
                      });
                      setModalOpen(true);
                    }}
                    className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium dark:border-slate-700"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(d.id)}
                    className="rounded-md border border-slate-200 p-1.5 text-rose-600 dark:border-slate-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{d.description}</p>

              <div className="mt-4 grid grid-cols-3 gap-3 border-y border-slate-100 py-3 text-xs dark:border-slate-800">
                <div>
                  <div className="text-slate-500">Students</div>
                  <div className="font-mono text-base font-semibold tabular-nums">{d.studentCount ?? 0}</div>
                </div>
                <div>
                  <div className="text-slate-500">Faculty</div>
                  <div className="font-mono text-base font-semibold tabular-nums">{d.facultyCount ?? 0}</div>
                </div>
                <div>
                  <div className="text-slate-500">Courses</div>
                  <div className="font-mono text-base font-semibold tabular-nums">{d.courseCount ?? 0}</div>
                </div>
              </div>

              <div className="mt-3 text-xs">
                <div className="text-slate-500">Department Head: <strong className="text-slate-900 dark:text-white">{d.headOfDepartmentName || 'Unassigned'}</strong></div>
                <div className="mt-1 text-slate-500">Programs: {d.degreePrograms.join(' · ')}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Department' : 'Create Department'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Department Name</label>
              <input type="text" required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Code</label>
              <input type="text" required value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Department Head</label>
              <select value={form.headOfDepartmentId} onChange={(e) => setForm((f) => ({ ...f, headOfDepartmentId: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
                <option value="">Select Faculty</option>
                {faculty.map((fac) => (
                  <option key={fac.id} value={fac.id}>{fac.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Established Year</label>
              <input type="number" value={form.establishedYear} onChange={(e) => setForm((f) => ({ ...f, establishedYear: Number(e.target.value) }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Degree Programs (comma-separated)</label>
            <input type="text" value={form.degreeProgramsText} onChange={(e) => setForm((f) => ({ ...f, degreeProgramsText: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Description</label>
            <textarea rows={3} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white">Save Department</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function CoursesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'super_admin' || user?.role === 'university_admin';
  const canManageMaterials = isAdmin || user?.role === 'faculty';

  const [courses, setCourses] = useState<EnrichedCourse[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [faculty, setFaculty] = useState<Faculty[]>([]);
  const [enrolledIds, setEnrolledIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [detailCourse, setDetailCourse] = useState<{ course: EnrichedCourse; enrolledStudents: Student[] } | null>(null);
  const [materialTitle, setMaterialTitle] = useState('');

  const [form, setForm] = useState({
    title: '',
    code: '',
    creditHours: 3,
    departmentId: 'dept-cs',
    instructorId: 'fac-1',
    semester: 5,
    capacity: 60,
    description: '',
    prerequisitesText: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [cRes, dRes, fRes, eRes] = await Promise.all([
        api.get<{ courses: EnrichedCourse[] }>('/courses'),
        api.get<{ departments: Department[] }>('/departments'),
        api.get<{ faculty: Faculty[] }>('/faculty'),
        api.get<{ enrollments: { courseId: string }[] }>('/enrollments'),
      ]);
      setCourses(cRes.data.courses);
      setDepartments(dRes.data.departments);
      setFaculty(fRes.data.faculty);
      setEnrolledIds(new Set(eRes.data.enrollments.map((e) => e.courseId)));
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = courses.filter((c) => {
    const q = search.toLowerCase().trim();
    if (!q) return true;
    return c.title.toLowerCase().includes(q) || c.code.toLowerCase().includes(q);
  });

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/courses', {
        ...form,
        prerequisites: form.prerequisitesText.split(',').map((s) => s.trim()).filter(Boolean),
      });
      toast.success('Course created');
      setModalOpen(false);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleEnroll = async (courseId: string) => {
    try {
      await api.post('/enrollments', { courseId });
      toast.success('Enrolled in course');
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const openDetail = async (id: string) => {
    try {
      const res = await api.get(`/courses/${id}`);
      setDetailCourse(res.data);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleUploadMaterial = async (file: File) => {
    if (!detailCourse) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      const up = await api.post<{ file: { name: string; url: string } }>('/uploads', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      await api.put(`/courses/${detailCourse.course.id}`, {
        newMaterial: {
          title: materialTitle.trim() || up.data.file.name,
          type: 'Document',
          url: up.data.file.url,
        },
      });
      toast.success('Study material added to course');
      setMaterialTitle('');
      openDetail(detailCourse.course.id);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Courses & Curriculum"
        subtitle="Browse university courses, credit hours, study materials, and enrollment capacity."
        actions={
          isAdmin && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create Course</span>
            </button>
          )
        }
      />

      <div className="mb-5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative max-w-md">
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search course code or title..."
            className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
        </div>
      </div>

      {loading ? (
        <LoadingRows rows={5} />
      ) : filtered.length === 0 ? (
        <EmptyState title="No courses found" description="Create a new course or clear your search filter." />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c) => {
            const isEnrolled = enrolledIds.has(c.id);
            return (
              <div key={c.id} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-mono font-semibold text-blue-700 dark:text-blue-400">
                      {c.code} · Sem {c.semester}
                    </span>
                    <span className="font-mono">{c.creditHours} Credits</span>
                  </div>
                  <h3 className="mt-2 font-display text-base font-bold text-slate-900 dark:text-white">{c.title}</h3>
                  <p className="mt-1.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">{c.description}</p>
                  <div className="mt-3 space-y-1 text-xs text-slate-500">
                    <div>Instructor: {c.instructorName}</div>
                    <div>
                      Enrollment: <span className="font-mono tabular-nums">{c.enrolledCount ?? 0}/{c.capacity}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => openDetail(c.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline dark:text-blue-400"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>Course Details</span>
                  </button>
                  {user?.role === 'student' &&
                    (isEnrolled ? (
                      <StatusText tone="success" label="Enrolled" />
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleEnroll(c.id)}
                        className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 dark:bg-blue-700"
                      >
                        Enroll
                      </button>
                    ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create New Course">
        <form onSubmit={handleCreateCourse} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Course Title</label>
              <input type="text" required value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Course Code</label>
              <input type="text" required placeholder="CS-401" value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Department</label>
              <select value={form.departmentId} onChange={(e) => setForm((f) => ({ ...f, departmentId: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Instructor</label>
              <select value={form.instructorId} onChange={(e) => setForm((f) => ({ ...f, instructorId: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
                {faculty.map((fac) => <option key={fac.id} value={fac.id}>{fac.name}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Credit Hours</label>
              <input type="number" min={1} max={6} value={form.creditHours} onChange={(e) => setForm((f) => ({ ...f, creditHours: Number(e.target.value) }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Semester</label>
              <input type="number" min={1} max={8} value={form.semester} onChange={(e) => setForm((f) => ({ ...f, semester: Number(e.target.value) }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Description</label>
            <textarea rows={3} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white">Create Course</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(detailCourse)} onClose={() => setDetailCourse(null)} title={detailCourse ? `${detailCourse.course.code} · ${detailCourse.course.title}` : ''} maxWidth="max-w-2xl">
        {detailCourse && (
          <div className="space-y-5 text-xs">
            <p className="text-sm text-slate-600 dark:text-slate-300">{detailCourse.course.description}</p>
            <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-800">
              <div className="font-semibold">Study Materials ({detailCourse.course.materials.length})</div>
              <ul className="mt-2 space-y-1.5">
                {detailCourse.course.materials.map((m) => (
                  <li key={m.id} className="flex items-center justify-between">
                    <span>{m.title} ({m.type})</span>
                    <span className="font-mono text-slate-400">{m.uploadedAt}</span>
                  </li>
                ))}
                {detailCourse.course.materials.length === 0 && <li className="text-slate-500">No materials uploaded yet.</li>}
              </ul>
              {canManageMaterials && (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <input
                    type="text"
                    value={materialTitle}
                    onChange={(e) => setMaterialTitle(e.target.value)}
                    placeholder="Material title (optional)"
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                  />
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white">
                    <Upload className="h-3.5 w-3.5" />
                    <span>Upload File</span>
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadMaterial(f);
                      }}
                    />
                  </label>
                </div>
              )}
            </div>

            <div>
              <div className="mb-2 font-semibold">Enrolled Students ({detailCourse.enrolledStudents.length})</div>
              <div className="max-h-40 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {detailCourse.enrolledStudents.map((st) => (
                  <div key={st.id} className="flex items-center justify-between px-3 py-2">
                    <span>{st.name}</span>
                    <span className="font-mono text-slate-500">{st.registrationNumber}</span>
                  </div>
                ))}
                {detailCourse.enrolledStudents.length === 0 && <div className="p-3 text-slate-500">No students enrolled yet.</div>}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
