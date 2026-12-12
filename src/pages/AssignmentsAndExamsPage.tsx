import React, { useCallback, useEffect, useState } from 'react';
import { Award, Check, Download, FileUp, Plus, Trash2 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { api, extractErrorMessage } from '../services/api';
import { EmptyState, LoadingRows, Modal, PageHeader, StatCard, StatusText } from '../components/ui/Primitives';
import { generateTranscriptPdf } from '../utils/exportUtils';
import type { Assignment, Course, Examination, ExamType, Result, Student, Submission, UniversitySettings } from '../types/campus';

interface EnrichedAssignment extends Assignment {
  courseCode?: string;
  courseTitle?: string;
  submissionCount?: number;
  mySubmission?: Submission;
}

interface EnrichedSubmission extends Submission {
  studentName?: string;
  registrationNumber?: string;
  assignmentTitle?: string;
  totalMarks?: number;
  courseCode?: string;
}

export function AssignmentsPage() {
  const { user } = useAuth();
  const canCreate = user?.role === 'super_admin' || user?.role === 'university_admin' || user?.role === 'faculty';

  const [assignments, setAssignments] = useState<EnrichedAssignment[]>([]);
  const [submissions, setSubmissions] = useState<EnrichedSubmission[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [submitTarget, setSubmitTarget] = useState<EnrichedAssignment | null>(null);
  const [gradeTarget, setGradeTarget] = useState<EnrichedSubmission | null>(null);

  const [newForm, setNewForm] = useState({ courseId: '', title: '', description: '', deadline: '2026-12-22', totalMarks: 100 });
  const [subNotes, setSubNotes] = useState('');
  const [uploadedFile, setUploadedFile] = useState<{ name: string; url: string } | null>(null);
  const [gradeForm, setGradeForm] = useState({ marks: 0, feedback: '' });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [asgRes, subRes, crsRes] = await Promise.all([
        api.get<{ assignments: EnrichedAssignment[] }>('/assignments'),
        api.get<{ submissions: EnrichedSubmission[] }>('/submissions'),
        api.get<{ courses: Course[] }>('/courses'),
      ]);
      setAssignments(asgRes.data.assignments);
      setSubmissions(subRes.data.submissions);
      setCourses(crsRes.data.courses);
      if (crsRes.data.courses[0] && !newForm.courseId) {
        setNewForm((f) => ({ ...f, courseId: crsRes.data.courses[0].id }));
      }
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [newForm.courseId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/assignments', newForm);
      toast.success('Assignment published to enrolled students');
      setCreateOpen(false);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleUploadFile = async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await api.post<{ file: { name: string; url: string } }>('/uploads', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setUploadedFile(res.data.file);
      toast.success(`Attached ${res.data.file.name}`);
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleSubmitWork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!submitTarget) return;
    try {
      await api.post('/submissions', {
        assignmentId: submitTarget.id,
        notes: subNotes,
        files: uploadedFile ? [uploadedFile] : [{ name: 'submission_notes.txt', url: '#' }],
      });
      toast.success('Assignment submitted successfully');
      setSubmitTarget(null);
      setSubNotes('');
      setUploadedFile(null);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradeTarget) return;
    try {
      await api.put(`/submissions/${gradeTarget.id}/grade`, {
        marks: Number(gradeForm.marks),
        feedback: gradeForm.feedback,
        status: 'graded',
      });
      toast.success('Grade and feedback recorded');
      setGradeTarget(null);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="Assignments & Coursework"
        subtitle="Publish coursework, submit assignment files, and review graded feedback."
        actions={
          canCreate && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create Assignment</span>
            </button>
          )
        }
      />

      {loading ? (
        <LoadingRows rows={5} />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {assignments.map((a) => {
              const status = a.mySubmission?.status || 'not_submitted';
              return (
                <div key={a.id} className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">
                        {a.courseCode} · Due {a.deadline.slice(0, 10)} · {a.totalMarks} Marks
                      </div>
                      <h3 className="mt-1 font-display text-base font-bold">{a.title}</h3>
                    </div>
                    {user?.role === 'student' ? (
                      <StatusText
                        tone={status === 'graded' ? 'success' : status === 'not_submitted' ? 'warning' : 'neutral'}
                        label={status.replace('_', ' ')}
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          await api.delete(`/assignments/${a.id}`);
                          toast.success('Assignment deleted');
                          loadData();
                        }}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{a.description}</p>

                  {a.mySubmission?.status === 'graded' && (
                    <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-200">
                      Score: <strong className="font-mono">{a.mySubmission.marks}/{a.totalMarks}</strong> · {a.mySubmission.feedback}
                    </div>
                  )}

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                    <span className="text-slate-500">
                      {canCreate ? `${a.submissionCount || 0} student submissions` : a.courseTitle}
                    </span>
                    {user?.role === 'student' && (
                      <button
                        type="button"
                        onClick={() => setSubmitTarget(a)}
                        className="rounded-lg bg-blue-700 px-3.5 py-1.5 font-semibold text-white hover:bg-blue-800"
                      >
                        {a.mySubmission ? 'Update Submission' : 'Submit Assignment'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {canCreate && (
            <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-200 px-5 py-3.5 font-display text-sm font-semibold dark:border-slate-800">
                Student Submissions Queue ({submissions.length})
              </div>
              {submissions.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">No student submissions received yet.</div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {submissions.map((s) => (
                    <div key={s.id} className="flex flex-col gap-3 p-4 text-xs sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {s.studentName} ({s.registrationNumber}) · {s.courseCode}
                        </div>
                        <div className="text-slate-500">
                          {s.assignmentTitle} · Submitted {s.submittedAt.slice(0, 10)}
                        </div>
                        {s.notes && <div className="mt-1 text-slate-600 dark:text-slate-300">Notes: {s.notes}</div>}
                      </div>
                      <div className="flex items-center gap-3">
                        <StatusText tone={s.status === 'graded' ? 'success' : 'warning'} label={s.status.replace('_', ' ')} />
                        {s.marks !== undefined && <span className="font-mono font-bold">{s.marks}/{s.totalMarks}</span>}
                        <button
                          type="button"
                          onClick={() => {
                            setGradeTarget(s);
                            setGradeForm({ marks: s.marks ?? 0, feedback: s.feedback || '' });
                          }}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 font-semibold hover:bg-slate-100 dark:border-slate-700"
                        >
                          {s.status === 'graded' ? 'Edit Grade' : 'Review & Grade'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Create Assignment Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Publish Assignment">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">Course</label>
            <select value={newForm.courseId} onChange={(e) => setNewForm((f) => ({ ...f, courseId: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
              {courses.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.title}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Title</label>
            <input type="text" required value={newForm.title} onChange={(e) => setNewForm((f) => ({ ...f, title: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Deadline</label>
              <input type="date" required value={newForm.deadline} onChange={(e) => setNewForm((f) => ({ ...f, deadline: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Total Marks</label>
              <input type="number" min={10} value={newForm.totalMarks} onChange={(e) => setNewForm((f) => ({ ...f, totalMarks: Number(e.target.value) }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Instructions</label>
            <textarea rows={3} required value={newForm.description} onChange={(e) => setNewForm((f) => ({ ...f, description: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white">Publish</button>
          </div>
        </form>
      </Modal>

      {/* Student Submission Modal */}
      <Modal open={Boolean(submitTarget)} onClose={() => setSubmitTarget(null)} title={submitTarget ? `Submit: ${submitTarget.title}` : ''}>
        <form onSubmit={handleSubmitWork} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium">Upload Assignment File (PDF, DOCX, ZIP, TXT)</label>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 p-4 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
              <FileUp className="h-4 w-4 text-blue-700" />
              <span>{uploadedFile ? `Selected: ${uploadedFile.name}` : 'Choose file to attach (Max 5MB)'}</span>
              <input
                type="file"
                accept=".pdf,.doc,.docx,.txt,.zip,.png,.jpg"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleUploadFile(f);
                }}
              />
            </label>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Submission Notes</label>
            <textarea rows={3} value={subNotes} onChange={(e) => setSubNotes(e.target.value)} placeholder="Describe your approach or repo notes..." className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSubmitTarget(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white">Confirm Submission</button>
          </div>
        </form>
      </Modal>

      {/* Grade Submission Modal */}
      <Modal open={Boolean(gradeTarget)} onClose={() => setGradeTarget(null)} title="Grade Assignment Submission">
        <form onSubmit={handleGrade} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">Marks Awarded (out of {gradeTarget?.totalMarks || 100})</label>
            <input type="number" min={0} max={gradeTarget?.totalMarks || 100} required value={gradeForm.marks} onChange={(e) => setGradeForm((f) => ({ ...f, marks: Number(e.target.value) }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Faculty Feedback</label>
            <textarea rows={3} required value={gradeForm.feedback} onChange={(e) => setGradeForm((f) => ({ ...f, feedback: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setGradeTarget(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white">Save Grade</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

interface EnrichedExam extends Examination {
  courseCode?: string;
  courseTitle?: string;
}

interface EnrichedResult extends Result {
  studentName?: string;
  registrationNumber?: string;
  courseCode?: string;
  courseTitle?: string;
  creditHours?: number;
}

export function ExaminationsPage() {
  const { user } = useAuth();
  const canManage = user?.role === 'super_admin' || user?.role === 'university_admin' || user?.role === 'faculty';
  const isAdmin = user?.role === 'super_admin' || user?.role === 'university_admin';

  const [exams, setExams] = useState<EnrichedExam[]>([]);
  const [results, setResults] = useState<EnrichedResult[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [settings, setSettings] = useState<UniversitySettings | null>(null);
  const [loading, setLoading] = useState(true);

  const [examModal, setExamModal] = useState(false);
  const [marksModal, setMarksModal] = useState(false);

  const [examForm, setExamForm] = useState({
    courseId: '',
    title: '',
    examType: 'final' as ExamType,
    date: '2026-12-20',
    startTime: '09:00',
    room: 'Main Hall A',
    totalMarks: 100,
    semester: 5,
    published: true,
  });

  const [marksForm, setMarksForm] = useState({
    studentId: '',
    courseId: '',
    obtainedMarks: 85,
    totalMarks: 100,
    semester: 5,
    published: true,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [exRes, resRes, crsRes, stuRes, setRes] = await Promise.all([
        api.get<{ examinations: EnrichedExam[] }>('/examinations'),
        api.get<{ results: EnrichedResult[] }>('/results'),
        api.get<{ courses: Course[] }>('/courses'),
        api.get<{ students: Student[] }>('/students'),
        api.get<{ settings: UniversitySettings }>('/settings'),
      ]);
      setExams(exRes.data.examinations);
      setResults(resRes.data.results);
      setCourses(crsRes.data.courses);
      setStudents(stuRes.data.students);
      setSettings(setRes.data.settings);
      if (crsRes.data.courses[0]) {
        setExamForm((f) => ({ ...f, courseId: f.courseId || crsRes.data.courses[0].id }));
        setMarksForm((f) => ({ ...f, courseId: f.courseId || crsRes.data.courses[0].id }));
      }
      if (stuRes.data.students[0]) {
        setMarksForm((f) => ({ ...f, studentId: f.studentId || stuRes.data.students[0].id }));
      }
    } catch (err) {
      toast.error(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Calculate CGPA from displayed results
  const totalCredits = results.reduce((s, r) => s + (r.creditHours || 3), 0);
  const weightedPts = results.reduce((s, r) => s + r.gradePoints * (r.creditHours || 3), 0);
  const cgpa = totalCredits > 0 ? weightedPts / totalCredits : 0;

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/examinations', examForm);
      toast.success('Examination scheduled');
      setExamModal(false);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleSaveMarks = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/results', marksForm);
      toast.success('Marks recorded and grade computed automatically');
      setMarksModal(false);
      loadData();
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  const handleDownloadTranscript = () => {
    const stu = students[0];
    generateTranscriptPdf({
      universityName: settings?.universityName || 'CAMPUS360 University',
      studentName: user?.role === 'student' ? user.name : stu?.name || 'Student',
      registrationNumber: stu?.registrationNumber || 'TRANSCRIPT',
      degreeProgram: stu?.degreeProgram || 'University Degree Program',
      cgpa,
      rows: results.map((r) => ({
        code: r.courseCode || r.courseId,
        title: r.courseTitle || '',
        credits: r.creditHours || 3,
        marks: r.obtainedMarks,
        total: r.totalMarks,
        grade: r.grade,
        points: r.gradePoints,
        semester: r.semester,
      })),
    });
    toast.success('Official PDF transcript downloaded');
  };

  return (
    <div>
      <PageHeader
        title="Examinations & Academic Results"
        subtitle="Configurable GPA calculation, examination hall schedules, and official PDF transcripts."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadTranscript}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download Transcript PDF</span>
            </button>
            {canManage && (
              <>
                <button
                  type="button"
                  onClick={() => setMarksModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                >
                  <Award className="h-3.5 w-3.5" />
                  <span>Enter Marks</span>
                </button>
                <button
                  type="button"
                  onClick={() => setExamModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white dark:bg-slate-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Schedule Exam</span>
                </button>
              </>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={async () => {
                  await api.put('/results/publish-all');
                  toast.success('All examination results published');
                  loadData();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 px-3.5 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Publish All</span>
              </button>
            )}
          </div>
        }
      />

      {user?.role === 'student' && (
        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatCard label="Cumulative CGPA" value={cgpa.toFixed(2)} meta="Weighted by course credit hours" />
          <StatCard label="Completed Credits" value={totalCredits} meta={`${results.length} graded courses`} />
          <StatCard label="Highest Score" value={`${Math.max(0, ...results.map((r) => r.obtainedMarks))}%`} meta="Verified examination record" />
        </div>
      )}

      {loading ? (
        <LoadingRows rows={6} />
      ) : (
        <div className="space-y-6">
          {/* Exam Schedule */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 font-display text-base font-semibold">Examination Schedule</h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {exams.map((ex) => (
                <div key={ex.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3.5 text-xs dark:border-slate-800">
                  <div>
                    <div className="font-mono font-semibold text-blue-700 dark:text-blue-400">
                      {ex.courseCode} · {ex.examType.toUpperCase()}
                    </div>
                    <div className="mt-0.5 font-semibold text-slate-900 dark:text-white">{ex.title}</div>
                    <div className="text-slate-500">Room: {ex.room} · Total {ex.totalMarks} Marks</div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div>{ex.date}</div>
                    <div className="text-slate-500">{ex.startTime}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Results Table & Analytics */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
              <div className="border-b border-slate-200 px-4 py-3 font-display text-sm font-semibold dark:border-slate-800">
                Grade Ledger & Results
              </div>
              {results.length === 0 ? (
                <div className="p-6"><EmptyState title="No published results" description="Published exam grades will appear here." /></div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Course</th>
                      {canManage && <th className="px-4 py-2.5 font-semibold">Student</th>}
                      <th className="px-4 py-2.5 font-semibold text-right">Sem</th>
                      <th className="px-4 py-2.5 font-semibold text-right">Cr</th>
                      <th className="px-4 py-2.5 font-semibold text-right">Marks</th>
                      <th className="px-4 py-2.5 font-semibold text-right">Grade</th>
                      <th className="px-4 py-2.5 font-semibold text-right">GP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {results.map((r) => (
                      <tr key={r.id}>
                        <td className="px-4 py-2.5">
                          <div className="font-mono font-semibold">{r.courseCode}</div>
                          <div className="text-[11px] text-slate-500">{r.courseTitle}</div>
                        </td>
                        {canManage && (
                          <td className="px-4 py-2.5">
                            <div>{r.studentName}</div>
                            <div className="font-mono text-[11px] text-slate-500">{r.registrationNumber}</div>
                          </td>
                        )}
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{r.semester}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{r.creditHours}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{r.obtainedMarks}/{r.totalMarks}</td>
                        <td className="px-4 py-2.5 text-right font-mono font-bold text-blue-700 dark:text-blue-400">{r.grade}</td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums">{r.gradePoints.toFixed(1)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="mb-3 font-display text-sm font-semibold">Marks Distribution</h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={results.slice(0, 8)}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="courseCode" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="obtainedMarks" name="Marks" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Schedule Exam Modal */}
      <Modal open={examModal} onClose={() => setExamModal(false)} title="Create Examination Schedule">
        <form onSubmit={handleCreateExam} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Course</label>
              <select value={examForm.courseId} onChange={(e) => setExamForm((f) => ({ ...f, courseId: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
                {courses.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.title}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Exam Type</label>
              <select value={examForm.examType} onChange={(e) => setExamForm((f) => ({ ...f, examType: e.target.value as ExamType }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
                <option value="midterm">Midterm</option>
                <option value="final">Final</option>
                <option value="quiz">Quiz</option>
                <option value="practical">Practical</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Exam Title</label>
              <input type="text" required value={examForm.title} onChange={(e) => setExamForm((f) => ({ ...f, title: e.target.value }))} placeholder="CS-301 Final Examination" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Date</label>
              <input type="date" required value={examForm.date} onChange={(e) => setExamForm((f) => ({ ...f, date: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Room</label>
              <input type="text" required value={examForm.room} onChange={(e) => setExamForm((f) => ({ ...f, room: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setExamModal(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white">Schedule Exam</button>
          </div>
        </form>
      </Modal>

      {/* Enter Marks Modal */}
      <Modal open={marksModal} onClose={() => setMarksModal(false)} title="Record Student Examination Marks">
        <form onSubmit={handleSaveMarks} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Student</label>
              <select value={marksForm.studentId} onChange={(e) => setMarksForm((f) => ({ ...f, studentId: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
                {students.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.registrationNumber})</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Course</label>
              <select value={marksForm.courseId} onChange={(e) => setMarksForm((f) => ({ ...f, courseId: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950">
                {courses.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.title}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Obtained Marks</label>
              <input type="number" min={0} max={marksForm.totalMarks} required value={marksForm.obtainedMarks} onChange={(e) => setMarksForm((f) => ({ ...f, obtainedMarks: Number(e.target.value) }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Total Marks</label>
              <input type="number" min={1} required value={marksForm.totalMarks} onChange={(e) => setMarksForm((f) => ({ ...f, totalMarks: Number(e.target.value) }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950" />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setMarksModal(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-xs">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white">Save & Compute Grade</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
