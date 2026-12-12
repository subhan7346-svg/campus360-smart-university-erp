import React, { useCallback, useEffect, useState } from 'react';
import { Download, Megaphone, Plus, Printer, Trash2 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { api, extractErrorMessage } from '../services/api';
import { EmptyState, LoadingRows, Modal, PageHeader, StatusText } from '../components/ui/Primitives';
import { exportToCsv, generateTableReportPdf } from '../utils/exportUtils';
import type { Announcement, Department } from '../types/campus';

export function AnnouncementsPage() {
  const { user } = useAuth();
  const canPublish = user?.role === 'super_admin' || user?.role === 'university_admin' || user?.role === 'faculty';
  const isAdmin = user?.role === 'super_admin' || user?.role === 'university_admin';

  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    title: '',
    description: '',
    audience: 'all' as Announcement['audience'],
    departmentId: '',
    priority: 'normal' as Announcement['priority'],
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [annRes, deptRes] = await Promise.all([
        api.get<{ announcements: Announcement[] }>('/announcements'),
        api.get<{ departments: Department[] }>('/departments'),
      ]);
      setAnnouncements(annRes.data.announcements);
      setDepartments(deptRes.data.departments);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/announcements', form);
      toast.success('Announcement published and notifications delivered');
      setModalOpen(false);
      setForm({ title: '', description: '', audience: 'all', departmentId: '', priority: 'normal' });
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Campus Announcements & Communications"
        subtitle="Broadcast institutional updates, exam notices, and departmental bulletins."
        actions={
          canPublish && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Publish Announcement</span>
            </button>
          )
        }
      />

      {loading ? (
        <LoadingRows rows={4} />
      ) : announcements.length === 0 ? (
        <EmptyState title="No announcements" description="University bulletins and faculty updates will appear here." />
      ) : (
        <div className="space-y-4">
          {announcements.map((a) => (
            <div key={a.id} className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <Megaphone className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                    <span className="capitalize">{a.audience} audience</span>
                    <span>·</span>
                    <span className="font-mono">{a.date.slice(0, 10)}</span>
                    <span>·</span>
                    <StatusText
                      tone={a.priority === 'urgent' ? 'danger' : a.priority === 'important' ? 'warning' : 'neutral'}
                      label={a.priority}
                    />
                  </div>
                  <h3 className="mt-2 font-display text-base font-bold text-slate-900 dark:text-white">{a.title}</h3>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={async () => {
                      await api.delete(`/announcements/${a.id}`);
                      toast.success('Announcement removed');
                      loadData();
                    }}
                    className="text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{a.description}</p>
              <div className="mt-3 text-xs text-slate-400">Posted by {a.createdByName}</div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create University Announcement">
        <form onSubmit={handlePublish} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">Headline</label>
            <input type="text" required value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Target Audience</label>
              <select value={form.audience} onChange={(e) => setForm((f) => ({ ...f, audience: e.target.value as Announcement['audience'] }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
                <option value="all">University-Wide</option>
                <option value="students">Students Only</option>
                <option value="faculty">Faculty Only</option>
                <option value="department">Specific Department</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Priority</label>
              <select value={form.priority} onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value as Announcement['priority'] }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
                <option value="normal">Normal</option>
                <option value="important">Important</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>
          {form.audience === 'department' && (
            <div>
              <label className="mb-1 block text-xs font-medium">Department</label>
              <select value={form.departmentId} onChange={(e) => setForm((f) => ({ ...f, departmentId: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
                <option value="">Select Department</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-medium">Message</label>
            <textarea rows={4} required value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white">Broadcast</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

type ReportTab = 'enrollment' | 'department' | 'faculty' | 'attendance' | 'performance' | 'fee' | 'library';

export function ReportsPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [deptFilter, setDeptFilter] = useState('all');
  const [semFilter, setSemFilter] = useState('all');
  const [activeTab, setActiveTab] = useState<ReportTab>('enrollment');
  const [reportData, setReportData] = useState<Record<string, Record<string, unknown>[]> | null>(null);
  const [loading, setLoading] = useState(true);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const [repRes, deptRes] = await Promise.all([
        api.get('/reports', { params: { departmentId: deptFilter, semester: semFilter } }),
        api.get<{ departments: Department[] }>('/departments'),
      ]);
      setReportData(repRes.data);
      setDepartments(deptRes.data.departments);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [deptFilter, semFilter]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const tabMap: Record<ReportTab, { label: string; key: string }> = {
    enrollment: { label: 'Student Enrollment', key: 'enrollmentReport' },
    department: { label: 'Departments', key: 'departmentReport' },
    faculty: { label: 'Faculty Workload', key: 'facultyReport' },
    attendance: { label: 'Attendance', key: 'attendanceReport' },
    performance: { label: 'Academic Performance', key: 'performanceReport' },
    fee: { label: 'Fee Collection', key: 'feeReport' },
    library: { label: 'Library Circulation', key: 'libraryReport' },
  };

  const rows = (reportData?.[tabMap[activeTab].key] as Record<string, unknown>[]) || [];
  const headers = rows.length > 0 ? Object.keys(rows[0]) : [];

  return (
    <div>
      <PageHeader
        title="Reports & Institutional Analytics"
        subtitle="Filter live university metrics and export PDF, CSV, or printable institutional reports."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print</span>
            </button>
            <button
              type="button"
              disabled={!rows.length}
              onClick={() => exportToCsv(`campus360_${activeTab}_report`, rows)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              disabled={!rows.length}
              onClick={() =>
                generateTableReportPdf(
                  `${tabMap[activeTab].label} Report`,
                  headers,
                  rows.map((r) => headers.map((h) => String(r[h] ?? '')))
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export PDF</span>
            </button>
          </div>
        }
      />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-1.5">
          {(Object.keys(tabMap) as ReportTab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setActiveTab(t)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                activeTab === t ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {tabMap[t].label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950">
            <option value="all">All Departments</option>
            {departments.map((d) => <option key={d.id} value={d.id}>{d.code}</option>)}
          </select>
          <select value={semFilter} onChange={(e) => setSemFilter(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950">
            <option value="all">All Semesters</option>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => <option key={s} value={s}>Sem {s}</option>)}
          </select>
        </div>
      </div>

      {loading ? (
        <LoadingRows rows={6} />
      ) : (
        <div className="space-y-6">
          {activeTab === 'department' && rows.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="mb-3 font-display text-sm font-semibold">Department Capacity Overview</h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={rows}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="code" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="students" name="Students" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="courses" name="Courses" fill="#6366F1" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {rows.length === 0 ? (
            <EmptyState title="No records for selected filters" description="Widen your department or semester filter." />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950">
                  <tr>
                    {headers.map((h) => (
                      <th key={h} className="px-4 py-3 font-semibold capitalize">
                        {h.replace(/([A-Z])/g, ' $1')}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rows.map((row, idx) => (
                    <tr key={idx}>
                      {headers.map((h) => (
                        <td key={h} className="px-4 py-2.5 font-mono text-[11px] tabular-nums">
                          {String(row[h] ?? '')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
