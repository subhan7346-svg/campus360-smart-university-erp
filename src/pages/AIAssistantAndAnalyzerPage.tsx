import React, { useCallback, useEffect, useState } from 'react';
import { Copy, MessageSquarePlus, Send, Sparkles, Trash2 } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { api, extractErrorMessage } from '../services/api';
import { EmptyState, LoadingRows, PageHeader, StatCard } from '../components/ui/Primitives';
import type { AIConversation, PerformanceAnalysisResult, Student } from '../types/campus';

const SUGGESTED_PROMPTS = [
  'Explain Raft consensus leader election step-by-step.',
  'Generate 5 practice MCQs on Dynamic Programming & memoization.',
  'Create study flashcards for CAP theorem and eventual consistency.',
  'Explain neural network backpropagation with a simple numerical intuition.',
];

const MODES = [
  { id: 'qa', label: 'Explain Concept' },
  { id: 'notes', label: 'Study Notes' },
  { id: 'summarize', label: 'Summarize' },
  { id: 'mcq', label: 'Generate MCQs' },
  { id: 'quiz', label: 'Practice Quiz' },
  { id: 'flashcards', label: 'Flashcards' },
  { id: 'code', label: 'Code Walkthrough' },
  { id: 'strategy', label: 'Study Strategy' },
] as const;

export function AIAssistantPage() {
  const [conversations, setConversations] = useState<AIConversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [subject, setSubject] = useState('Distributed Systems (CS-301)');
  const [difficulty, setDifficulty] = useState<'Beginner' | 'Intermediate' | 'Advanced'>('Intermediate');
  const [mode, setMode] = useState<string>('qa');
  const [prompt, setPrompt] = useState('');
  const [sending, setSending] = useState(false);
  const [apiErrorBanner, setApiErrorBanner] = useState<{ message: string; pendingPrompt: string } | null>(null);

  const loadConversations = useCallback(async () => {
    try {
      const res = await api.get<{ conversations: AIConversation[] }>('/ai/conversations');
      setConversations(res.data.conversations);
      if (res.data.conversations[0] && !activeId) {
        setActiveId(res.data.conversations[0].id);
      }
    } catch {
      // ignore initial
    }
  }, [activeId]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  const activeConv = conversations.find((c) => c.id === activeId) || null;

  const sendPrompt = async (textToSend: string, useOfflineSample = false) => {
    const trimmed = textToSend.trim();
    if (!trimmed) return;
    setSending(true);
    setApiErrorBanner(null);

    try {
      const res = await api.post<{ conversation: AIConversation }>('/ai/chat', {
        conversationId: activeConv?.id,
        prompt: trimmed,
        subject,
        difficulty,
        mode,
        useOfflineSample,
      });

      const updated = res.data.conversation;
      setConversations((prev) => {
        const exists = prev.some((c) => c.id === updated.id);
        return exists ? prev.map((c) => (c.id === updated.id ? updated : c)) : [updated, ...prev];
      });
      setActiveId(updated.id);
      setPrompt('');
    } catch (err: unknown) {
      const msg = extractErrorMessage(err, 'AI service could not complete this request.');
      setApiErrorBanner({ message: msg, pendingPrompt: trimmed });
      toast.error(msg);
    } finally {
      setSending(false);
    }
  };

  const handleDeleteConv = async (id: string) => {
    try {
      await api.delete(`/ai/conversations/${id}`);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeId === id) setActiveId(null);
      toast.success('Conversation cleared');
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div>
      <PageHeader
        title="AI Academic Assistant"
        subtitle="Ask academic questions, generate MCQs, study notes, flashcards, and programming explanations."
        actions={
          <button
            type="button"
            onClick={() => {
              setActiveId(null);
              setApiErrorBanner(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            <span>New Conversation</span>
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Conversation History Sidebar */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 font-display text-xs font-semibold text-slate-500">Study Context</div>
          <div className="space-y-3 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <label className="mb-1 block text-xs font-medium">Subject</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Difficulty</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as 'Beginner' | 'Intermediate' | 'Advanced')}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Output Mode</label>
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                >
                  {MODES.map((m) => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="mt-4 mb-2 font-display text-xs font-semibold text-slate-500">
            Saved Conversations ({conversations.length})
          </div>
          <div className="max-h-72 space-y-1.5 overflow-y-auto">
            {conversations.length === 0 ? (
              <p className="py-4 text-xs text-slate-400">No conversations yet.</p>
            ) : (
              conversations.map((c) => (
                <div
                  key={c.id}
                  className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs ${
                    activeConv?.id === c.id
                      ? 'bg-blue-50 text-blue-900 dark:bg-blue-950/50 dark:text-blue-200'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveId(c.id)}
                    className="min-w-0 flex-1 truncate text-left font-medium"
                  >
                    {c.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteConv(c.id)}
                    className="text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Chat Workspace */}
        <div className="flex min-h-[540px] flex-col rounded-xl border border-slate-200 bg-white lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <Sparkles className="h-4 w-4 text-blue-700 dark:text-blue-400" />
              <span>{activeConv ? activeConv.title : 'New Study Session'}</span>
            </div>
            {activeConv && (
              <button
                type="button"
                onClick={() => handleDeleteConv(activeConv.id)}
                className="text-xs text-slate-500 hover:text-rose-600"
              >
                Clear Conversation
              </button>
            )}
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {!activeConv ? (
              <div className="space-y-4">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Choose a suggested academic prompt below or enter your own topic, code snippet, or lecture notes.
                </p>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {SUGGESTED_PROMPTS.map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => sendPrompt(sp)}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-left text-xs font-medium text-slate-800 hover:border-blue-600 hover:text-blue-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200"
                    >
                      {sp}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              activeConv.messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-xl p-4 text-sm ${
                    m.role === 'user'
                      ? 'ml-auto max-w-2xl bg-blue-700 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200'
                  }`}
                >
                  {m.isOfflineFallback && (
                    <div className="mb-2 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                      Offline Sample Preview (Live Gemini API unavailable)
                    </div>
                  )}
                  <div className="whitespace-pre-wrap leading-relaxed">{m.content}</div>
                  {m.role === 'assistant' && (
                    <div className="mt-3 flex justify-end border-t border-slate-200/70 pt-2 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(m.content);
                          toast.success('Response copied');
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white"
                      >
                        <Copy className="h-3 w-3" />
                        <span>Copy</span>
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}

            {sending && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-950">
                Generating structured academic response...
              </div>
            )}

            {apiErrorBanner && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                <div className="font-semibold">Live AI Notice: {apiErrorBanner.message}</div>
                <p className="mt-1">
                  If you haven’t attached a Gemini API key in Settings → Secrets yet, you can still inspect a sample study guide for this prompt:
                </p>
                <button
                  type="button"
                  onClick={() => sendPrompt(apiErrorBanner.pendingPrompt, true)}
                  className="mt-2.5 rounded-lg bg-amber-700 px-3 py-1.5 font-semibold text-white hover:bg-amber-800"
                >
                  Load Offline Sample Response
                </button>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendPrompt(prompt);
            }}
            className="flex items-center gap-2 border-t border-slate-200 p-4 dark:border-slate-800"
          >
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={`Ask about ${subject}...`}
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="submit"
              disabled={sending || !prompt.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export function AIAnalyzerPage() {
  const { user } = useAuth();
  const isStaff = user?.role !== 'student';

  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [analysis, setAnalysis] = useState<PerformanceAnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  useEffect(() => {
    if (isStaff) {
      api.get<{ students: Student[] }>('/students').then((res) => {
        setStudents(res.data.students);
        if (res.data.students[0]) setSelectedStudentId(res.data.students[0].id);
      });
    }
  }, [isStaff]);

  const runAnalysis = useCallback(async (studentId?: string, useOfflineSample = false) => {
    setLoading(true);
    setApiError(null);
    try {
      const res = await api.post<PerformanceAnalysisResult>('/ai/performance-analysis', {
        studentId: studentId || undefined,
        useOfflineSample,
      });
      setAnalysis(res.data);
    } catch (err: unknown) {
      const msg = extractErrorMessage(err, 'Could not complete AI performance analysis.');
      setApiError(msg);
      // If server included base metrics, still show them honestly
      const axiosData = (err as { response?: { data?: { baseAnalysis?: Omit<PerformanceAnalysisResult, 'aiInsights' | 'generatedAt' | 'usedFallback'> } } })?.response?.data;
      if (axiosData?.baseAnalysis) {
        setAnalysis({
          ...axiosData.baseAnalysis,
          aiInsights: {
            summary: 'Live Gemini narrative pending API availability. Deterministic academic records are displayed below.',
            academicPerformance: '',
            attendanceAnalysis: '',
            subjectStrengths: [],
            subjectWeaknesses: [],
            improvementOpportunities: [],
            studyRecommendations: [],
            revisionSchedule: [],
          },
          generatedAt: new Date().toISOString(),
          usedFallback: false,
        });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isStaff || selectedStudentId) {
      runAnalysis(selectedStudentId || undefined, false);
    }
  }, [isStaff, selectedStudentId, runAnalysis]);

  return (
    <div>
      <PageHeader
        title="AI Student Performance Analyzer"
        subtitle="Evidence-based academic diagnostics grounded strictly in recorded exam marks, attendance, and assignments."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isStaff && students.length > 0 && (
              <select
                value={selectedStudentId}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-900"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.registrationNumber})
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              disabled={loading}
              onClick={() => runAnalysis(selectedStudentId || undefined, false)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{loading ? 'Analyzing...' : 'Refresh Gemini Analysis'}</span>
            </button>
          </div>
        }
      />

      {apiError && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          <div className="font-semibold">Live AI Notice: {apiError}</div>
          <p className="mt-1">Real academic metrics below are computed directly from university records. You can generate a rule-based study recommendation preview while offline:</p>
          <button
            type="button"
            onClick={() => runAnalysis(selectedStudentId || undefined, true)}
            className="mt-2.5 rounded-lg bg-amber-700 px-3 py-1.5 font-semibold text-white hover:bg-amber-800"
          >
            Generate Offline Recommendations Preview
          </button>
        </div>
      )}

      {loading && !analysis ? (
        <LoadingRows rows={6} />
      ) : !analysis ? (
        <EmptyState title="No academic records selected" description="Select a student to inspect verified performance analytics." />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Composite Score" value={`${analysis.metrics.performanceScore}/100`} meta="Weighted GPA + Attendance + Submissions" />
            <StatCard label="Cumulative CGPA" value={analysis.metrics.cgpa.toFixed(2)} meta={`${analysis.metrics.completedCredits} credit hours`} />
            <StatCard label="Attendance Rate" value={`${analysis.metrics.attendancePercent}%`} meta="Recorded lecture sessions" />
            <StatCard label="Assignment Completion" value={`${analysis.metrics.submissionRate}%`} meta={`${analysis.metrics.gradedCourses} graded subjects`} />
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-4 font-display text-base font-semibold">Subject Marks vs Attendance (%)</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analysis.subjectBreakdown}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="courseCode" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="marksPercent" name="Marks %" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="attendancePercent" name="Attendance %" fill="#0F766E" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-4 font-display text-base font-semibold">Semester GPA Trend</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analysis.semesterTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="semester" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 4]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Line type="monotone" dataKey="gpa" name="Semester GPA" stroke="#1D4ED8" strokeWidth={2.5} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Structured AI Categories */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
              <h2 className="font-display text-lg font-bold">
                Diagnostic Report · {analysis.studentName} ({analysis.registrationNumber})
              </h2>
              {analysis.usedFallback && (
                <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                  Rule-Based Offline Preview
                </span>
              )}
            </div>

            <p className="mt-4 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
              {analysis.aiInsights.summary}
            </p>

            <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
              <div className="rounded-lg border border-slate-200 p-4 text-xs dark:border-slate-800">
                <div className="font-semibold text-slate-900 dark:text-white">Academic Performance</div>
                <p className="mt-1.5 leading-relaxed text-slate-600 dark:text-slate-300">
                  {analysis.aiInsights.academicPerformance || 'Awaiting AI analysis.'}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 p-4 text-xs dark:border-slate-800">
                <div className="font-semibold text-slate-900 dark:text-white">Attendance Patterns</div>
                <p className="mt-1.5 leading-relaxed text-slate-600 dark:text-slate-300">
                  {analysis.aiInsights.attendanceAnalysis || 'Awaiting AI analysis.'}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 p-4 text-xs dark:border-slate-800">
                <div className="font-semibold text-emerald-700 dark:text-emerald-400">Subject Strengths</div>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-slate-600 dark:text-slate-300">
                  {analysis.aiInsights.subjectStrengths.map((s, i) => <li key={i}>{s}</li>)}
                </ul>
              </div>

              <div className="rounded-lg border border-slate-200 p-4 text-xs dark:border-slate-800">
                <div className="font-semibold text-rose-700 dark:text-rose-400">Subject Weaknesses & Risks</div>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-slate-600 dark:text-slate-300">
                  {analysis.aiInsights.subjectWeaknesses.length > 0 ? (
                    analysis.aiInsights.subjectWeaknesses.map((w, i) => <li key={i}>{w}</li>)
                  ) : (
                    <li>No failing or high-risk subjects detected.</li>
                  )}
                </ul>
              </div>

              <div className="rounded-lg border border-slate-200 p-4 text-xs dark:border-slate-800">
                <div className="font-semibold text-blue-700 dark:text-blue-400">Improvement Opportunities</div>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-slate-600 dark:text-slate-300">
                  {analysis.aiInsights.improvementOpportunities.map((item, i) => <li key={i}>{item}</li>)}
                </ul>
              </div>

              <div className="rounded-lg border border-slate-200 p-4 text-xs dark:border-slate-800">
                <div className="font-semibold text-slate-900 dark:text-white">Study Recommendations</div>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-slate-600 dark:text-slate-300">
                  {analysis.aiInsights.studyRecommendations.map((item, i) => <li key={i}>{item}</li>)}
                </ul>
              </div>
            </div>

            {analysis.aiInsights.revisionSchedule.length > 0 && (
              <div className="mt-6 border-t border-slate-200 pt-4 dark:border-slate-800">
                <div className="mb-3 font-display text-sm font-semibold">Suggested Weekly Revision Schedule</div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {analysis.aiInsights.revisionSchedule.map((slot, i) => (
                    <div key={i} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950">
                      <div className="font-semibold text-blue-700 dark:text-blue-400">{slot.day}</div>
                      <div className="mt-1 font-medium text-slate-900 dark:text-white">{slot.focus}</div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-500">{slot.duration}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
