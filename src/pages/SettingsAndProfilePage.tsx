import React, { useCallback, useEffect, useState } from 'react';
import { Check, Plus, RefreshCw, Save, Upload } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { api, extractErrorMessage } from '../services/api';
import { LoadingRows, Modal, PageHeader, StatusText } from '../components/ui/Primitives';
import type { AcademicSession, ActivityLog, UniversitySettings, User } from '../types/campus';

export function SettingsPage() {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'super_admin';

  const [settings, setSettings] = useState<UniversitySettings | null>(null);
  const [sessions, setSessions] = useState<AcademicSession[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [recalc, setRecalc] = useState(false);

  const [sessionModal, setSessionModal] = useState(false);
  const [adminModal, setAdminModal] = useState(false);
  const [newSession, setNewSession] = useState({ name: 'Spring 2027', startDate: '2027-01-15', endDate: '2027-05-20', active: true });
  const [newAdmin, setNewAdmin] = useState({ name: '', email: '', password: '', role: 'university_admin' as 'university_admin' | 'super_admin' });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [setRes, sesRes, usrRes, logRes] = await Promise.all([
        api.get<{ settings: UniversitySettings }>('/settings'),
        api.get<{ sessions: AcademicSession[] }>('/sessions'),
        api.get<{ users: User[] }>('/users'),
        api.get<{ logs: ActivityLog[] }>('/activity-logs'),
      ]);
      setSettings(setRes.data.settings);
      setSessions(sesRes.data.sessions);
      setUsers(usrRes.data.users);
      setLogs(logRes.data.logs);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    try {
      await api.put('/settings', { ...settings, recalculateResults: recalc });
      toast.success('University policies and settings saved');
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleAddSession = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/sessions', newSession);
      toast.success('Academic session added');
      setSessionModal(false);
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/users/admin', newAdmin);
      toast.success('Administrator account created');
      setAdminModal(false);
      setNewAdmin({ name: '', email: '', password: '', role: 'university_admin' });
      loadAll();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  if (loading || !settings) return <LoadingRows rows={6} />;

  return (
    <div>
      <PageHeader
        title="Administration & University Settings"
        subtitle="Configure university identity, academic sessions, grading policies, attendance rules, and audit logs."
        actions={
          isSuperAdmin && (
            <button
              type="button"
              onClick={async () => {
                await api.post('/settings/reset-demo');
                toast.success('Demonstration dataset restored to baseline');
                loadAll();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Reset Demo Data</span>
            </button>
          )
        }
      />

      <div className="space-y-6">
        {/* University Profile & Policy Form */}
        <form onSubmit={handleSaveSettings} className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
            <h2 className="font-display text-base font-semibold">Institution Profile & Academic Policies</h2>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Policies</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">University Name</label>
              <input
                type="text"
                value={settings.universityName}
                onChange={(e) => setSettings({ ...settings, universityName: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Registrar Contact Email</label>
              <input
                type="email"
                value={settings.contactEmail}
                onChange={(e) => setSettings({ ...settings, contactEmail: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Minimum Attendance Threshold (%)</label>
              <input
                type="number"
                min={50}
                max={95}
                value={settings.minAttendancePercent}
                onChange={(e) => setSettings({ ...settings, minAttendancePercent: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Warning Attendance Threshold (%)</label>
              <input
                type="number"
                min={50}
                max={98}
                value={settings.warningAttendancePercent}
                onChange={(e) => setSettings({ ...settings, warningAttendancePercent: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          {/* Configurable Grading Scale */}
          <div className="mt-6 border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold">Configurable Grading Policy Scale</h3>
              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <input type="checkbox" checked={recalc} onChange={(e) => setRecalc(e.target.checked)} />
                <span>Recalculate existing student grades on save</span>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {settings.gradingScale.map((rule, idx) => (
                <div key={rule.grade} className="rounded-lg border border-slate-200 p-2.5 text-xs dark:border-slate-800">
                  <div className="font-mono font-bold text-blue-700 dark:text-blue-400">Grade {rule.grade}</div>
                  <div className="mt-1 flex items-center gap-1">
                    <span className="text-[11px] text-slate-500">Min%:</span>
                    <input
                      type="number"
                      value={rule.minPercent}
                      onChange={(e) => {
                        const next = [...settings.gradingScale];
                        next[idx] = { ...rule, minPercent: Number(e.target.value) };
                        setSettings({ ...settings, gradingScale: next });
                      }}
                      className="w-14 rounded border border-slate-300 px-1.5 py-0.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                  <div className="mt-1 flex items-center gap-1">
                    <span className="text-[11px] text-slate-500">GP:</span>
                    <input
                      type="number"
                      step="0.1"
                      value={rule.points}
                      onChange={(e) => {
                        const next = [...settings.gradingScale];
                        next[idx] = { ...rule, points: Number(e.target.value) };
                        setSettings({ ...settings, gradingScale: next });
                      }}
                      className="w-14 rounded border border-slate-300 px-1.5 py-0.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </form>

        {/* Academic Sessions + Super Admin User Roles */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-base font-semibold">Academic Sessions</h2>
              <button
                type="button"
                onClick={() => setSessionModal(true)}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white dark:bg-blue-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Session</span>
              </button>
            </div>
            <div className="divide-y divide-slate-100 text-xs dark:divide-slate-800">
              {sessions.map((s) => (
                <div key={s.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <div className="font-semibold">{s.name}</div>
                    <div className="font-mono text-[11px] text-slate-500">{s.startDate} to {s.endDate}</div>
                  </div>
                  {s.active ? (
                    <StatusText tone="success" label="Active Session" />
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        await api.put(`/sessions/${s.id}/activate`);
                        toast.success(`Activated ${s.name}`);
                        loadAll();
                      }}
                      className="rounded-md border border-slate-300 px-2.5 py-1 font-medium hover:bg-slate-100 dark:border-slate-700"
                    >
                      Set Active
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-base font-semibold">User & Role Governance ({users.length})</h2>
              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => setAdminModal(true)}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Admin</span>
                </button>
              )}
            </div>
            <div className="max-h-60 divide-y divide-slate-100 overflow-y-auto text-xs dark:divide-slate-800">
              {users.map((u) => (
                <div key={u.id} className="flex items-center justify-between py-2">
                  <div>
                    <div className="font-semibold">{u.name}</div>
                    <div className="font-mono text-[11px] text-slate-500">{u.email} · {u.role}</div>
                  </div>
                  {isSuperAdmin && u.id !== user?.id ? (
                    <button
                      type="button"
                      onClick={async () => {
                        const nextStatus = u.status === 'active' ? 'inactive' : 'active';
                        await api.put(`/users/${u.id}/status`, { status: nextStatus });
                        toast.success(`Account ${nextStatus}`);
                        loadAll();
                      }}
                      className="rounded-md border border-slate-300 px-2.5 py-1 text-[11px] font-medium dark:border-slate-700"
                    >
                      {u.status === 'active' ? 'Deactivate' : 'Activate'}
                    </button>
                  ) : (
                    <StatusText tone={u.status === 'active' ? 'success' : 'danger'} label={u.status} />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* System Audit Logs */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 font-display text-base font-semibold">System Audit & Activity Logs</h2>
          <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto text-xs dark:divide-slate-800">
            {logs.map((l) => (
              <div key={l.id} className="flex flex-col justify-between gap-1 py-2 sm:flex-row sm:items-center">
                <div>
                  <span className="font-semibold text-slate-900 dark:text-white">{l.action}</span>
                  <span className="ml-2 text-slate-500">· {l.userName} ({l.module})</span>
                </div>
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {new Date(l.timestamp).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <Modal open={sessionModal} onClose={() => setSessionModal(false)} title="Create Academic Session">
        <form onSubmit={handleAddSession} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">Session Label</label>
            <input type="text" required value={newSession.name} onChange={(e) => setNewSession((s) => ({ ...s, name: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Start Date</label>
              <input type="date" required value={newSession.startDate} onChange={(e) => setNewSession((s) => ({ ...s, startDate: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">End Date</label>
              <input type="date" required value={newSession.endDate} onChange={(e) => setNewSession((s) => ({ ...s, endDate: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSessionModal(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white">Create Session</button>
          </div>
        </form>
      </Modal>

      <Modal open={adminModal} onClose={() => setAdminModal(false)} title="Create Administrator Account">
        <form onSubmit={handleAddAdmin} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">Full Name</label>
            <input type="text" required value={newAdmin.name} onChange={(e) => setNewAdmin((a) => ({ ...a, name: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Email</label>
            <input type="email" required value={newAdmin.email} onChange={(e) => setNewAdmin((a) => ({ ...a, email: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Password</label>
            <input type="password" required minLength={6} value={newAdmin.password} onChange={(e) => setNewAdmin((a) => ({ ...a, password: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Admin Role</label>
            <select value={newAdmin.role} onChange={(e) => setNewAdmin((a) => ({ ...a, role: e.target.value as 'university_admin' | 'super_admin' }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
              <option value="university_admin">University Admin</option>
              <option value="super_admin">Super Admin</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAdminModal(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white">Create Admin</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function ProfilePage() {
  const { user, updateLocalUser, theme, setTheme } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || '');
  const [prefs, setPrefs] = useState(
    user?.notificationPreferences || { academic: true, examinations: true, fees: true, announcements: true }
  );
  const [passForm, setPassForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });

  if (!user) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.put<{ user: User }>('/auth/profile', {
        name,
        phone,
        avatarUrl,
        themePreference: theme,
        notificationPreferences: prefs,
      });
      updateLocalUser(res.data.user);
      toast.success('Profile updated');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleAvatarUpload = async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await api.post<{ file: { url: string } }>('/uploads', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setAvatarUrl(res.data.file.url);
      toast.success('Photo uploaded. Click Save Profile to apply.');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passForm.newPassword !== passForm.confirmPassword) {
      toast.error('New passwords do not match');
      return;
    }
    try {
      await api.put('/auth/password', {
        currentPassword: passForm.currentPassword,
        newPassword: passForm.newPassword,
      });
      toast.success('Password updated');
      setPassForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader title="My Profile & Account Preferences" subtitle="Update personal contact information, appearance, notifications, and password." />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form onSubmit={handleSaveProfile} className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
            <img src={avatarUrl || user.avatarUrl} alt={user.name} referrerPolicy="no-referrer" className="h-16 w-16 rounded-full border border-slate-200 object-cover" />
            <div>
              <h2 className="font-display text-lg font-bold">{user.name}</h2>
              <div className="text-xs text-slate-500">{user.email} · {user.departmentName || user.role}</div>
              <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1 text-xs font-medium hover:bg-slate-100 dark:border-slate-700">
                <Upload className="h-3 w-3" />
                <span>Upload Avatar</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleAvatarUpload(f);
                  }}
                />
              </label>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Full Name</label>
              <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Phone Number</label>
              <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Workspace Theme</label>
              <select value={theme} onChange={(e) => setTheme(e.target.value as 'light' | 'dark')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
                <option value="light">Light Workspace</option>
                <option value="dark">Dark Slate Workspace</option>
              </select>
            </div>
          </div>

          <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="mb-2 text-xs font-semibold">Notification Preferences</div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {(['academic', 'examinations', 'fees', 'announcements'] as const).map((k) => (
                <label key={k} className="flex items-center gap-2 capitalize">
                  <input
                    type="checkbox"
                    checked={Boolean(prefs[k])}
                    onChange={(e) => setPrefs((p) => ({ ...p, [k]: e.target.checked }))}
                  />
                  <span>{k} updates</span>
                </label>
              ))}
            </div>
          </div>

          <div className="mt-6">
            <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800">
              <Check className="h-3.5 w-3.5" />
              <span>Save Profile</span>
            </button>
          </div>
        </form>

        <form onSubmit={handlePasswordChange} className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-base font-semibold">Security & Password</h2>
          <p className="mt-1 text-xs text-slate-500">Passwords are encrypted with bcrypt before storage.</p>
          <div className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Current Password</label>
              <input type="password" required value={passForm.currentPassword} onChange={(e) => setPassForm((p) => ({ ...p, currentPassword: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">New Password</label>
              <input type="password" required minLength={6} value={passForm.newPassword} onChange={(e) => setPassForm((p) => ({ ...p, newPassword: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Confirm New Password</label>
              <input type="password" required minLength={6} value={passForm.confirmPassword} onChange={(e) => setPassForm((p) => ({ ...p, confirmPassword: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <button type="submit" className="mt-2 w-full rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 dark:bg-blue-700">
              Update Password
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
