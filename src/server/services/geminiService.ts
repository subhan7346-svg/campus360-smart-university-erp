import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { PerformanceAnalysisResult } from '../../types/campus.ts';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export type AssistantMode =
  | 'qa'
  | 'summarize'
  | 'notes'
  | 'mcq'
  | 'quiz'
  | 'flashcards'
  | 'code'
  | 'strategy';

const MODE_INSTRUCTIONS: Record<AssistantMode, string> = {
  qa: 'Provide a clear, step-by-step student-friendly academic explanation with concrete intuition and a concise recap.',
  summarize: 'Summarize the provided study material into key takeaways, core definitions, and high-yield bullet points.',
  notes: 'Generate structured, exam-ready university lecture notes with clear headings, formulas/concepts, and examples.',
  mcq: 'Generate 5 multiple-choice questions (A–D) with an answer key and brief explanations for each option.',
  quiz: 'Create a balanced practice quiz containing 3 short-answer questions and 2 long-form analytical questions with solution outlines.',
  flashcards: 'Generate 6 high-retention study flashcards formatted cleanly with Question / Front and Answer / Back.',
  code: 'Explain the programming concept or code step-by-step, covering time/space complexity, edge cases, and clean example code.',
  strategy: 'Provide an actionable study strategy, spaced-repetition plan, and common exam pitfalls to avoid.',
};

export async function generateAcademicAssistantReply(params: {
  prompt: string;
  subject: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  mode: AssistantMode;
  history: { role: 'user' | 'assistant'; content: string }[];
}): Promise<{ text: string; isOfflineFallback: boolean; errorMessage?: string }> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      text: '',
      isOfflineFallback: false,
      errorMessage: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
    };
  }

  const systemInstruction = [
    'You are the CAMPUS360 Academic Assistant, a knowledgeable, encouraging university tutor.',
    `Subject Focus: ${params.subject || 'General University Studies'}.`,
    `Difficulty Level: ${params.difficulty}. Tailor depth, terminology, and examples to this level.`,
    `Task Mode (${params.mode}): ${MODE_INSTRUCTIONS[params.mode] || MODE_INSTRUCTIONS.qa}`,
    'Keep formatting clean with Markdown headings, numbered steps, and concise code blocks where helpful. Never invent fake student grades or institutional records.',
  ].join('\n');

  const conversationTranscript = params.history
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'Student' : 'Tutor'}: ${m.content}`)
    .join('\n\n');

  const fullPrompt = conversationTranscript
    ? `Previous context:\n${conversationTranscript}\n\nCurrent student request:\n${params.prompt}`
    : params.prompt;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: fullPrompt,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const text = (response.text ?? '').trim();
    if (!text) {
      return {
        text: '',
        isOfflineFallback: false,
        errorMessage: 'The AI model returned an empty response. Please refine your prompt and try again.',
      };
    }

    return { text, isOfflineFallback: false };
  } catch (err) {
    const msg = (err as Error).message || 'Gemini API request failed.';
    return {
      text: '',
      isOfflineFallback: false,
      errorMessage: msg,
    };
  }
}

export function buildSampleAssistantFallback(params: {
  prompt: string;
  subject: string;
  difficulty: string;
  mode: AssistantMode;
}): string {
  const subj = params.subject || 'University Coursework';
  if (params.mode === 'mcq') {
    return [
      `### Sample Practice MCQs — ${subj} (${params.difficulty})`,
      `*Offline sample preview generated because the live Gemini API key is unavailable.*`,
      '',
      '1. **Which property guarantees that at most one leader is elected per term in consensus protocols like Raft?**',
      '   - A) Randomized heartbeat jitter',
      '   - B) Majority quorum intersection with single-vote-per-term',
      '   - C) Static node ID ordering',
      '   - D) Asynchronous gossip',
      '   - **Answer: B** — Any two strict majorities overlap by at least one node.',
      '',
      '2. **What is the primary purpose of asymptotic Big-O analysis?**',
      '   - A) Measuring exact CPU clock cycles on one machine',
      '   - B) Characterizing growth rate independent of hardware constants',
      '   - C) Estimating RAM voltage draw',
      '   - D) Eliminating all base cases',
      '   - **Answer: B** — Big-O isolates scaling behavior as input size grows.',
    ].join('\n');
  }

  if (params.mode === 'flashcards') {
    return [
      `### Sample Study Flashcards — ${subj} (${params.difficulty})`,
      `*Offline sample preview generated because the live Gemini API key is unavailable.*`,
      '',
      '- **Card 1 (Front):** What is the core trade-off described by the CAP theorem?',
      '  **Back:** Under a network partition (P), a distributed data store must choose between Consistency (C) and Availability (A).',
      '- **Card 2 (Front):** When should you prefer dynamic programming over greedy algorithms?',
      '  **Back:** When the problem exhibits overlapping subproblems and optimal substructure, but local greedy choices do not guarantee global optimality.',
    ].join('\n');
  }

  return [
    `### Sample Academic Guide — ${subj} (${params.difficulty})`,
    `*Offline sample preview generated because the live Gemini API key is unavailable.*`,
    '',
    `Regarding your question: **"${params.prompt.slice(0, 120)}"**`,
    '',
    '1. **Core Principle:** Break the topic into foundational definitions first, then trace one concrete worked example by hand.',
    '2. **Active Recall Step:** Write down the key invariant or theorem without notes, then verify edge cases.',
    '3. **Exam Readiness:** Practice explaining the mechanism in three concise sentences and one diagram.',
  ].join('\n');
}

export async function generatePerformanceInsightsWithGemini(
  baseAnalysis: Omit<PerformanceAnalysisResult, 'aiInsights' | 'generatedAt' | 'usedFallback'>
): Promise<{
  aiInsights: PerformanceAnalysisResult['aiInsights'] | null;
  errorMessage?: string;
}> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      aiInsights: null,
      errorMessage: 'GEMINI_API_KEY is not configured in Settings > Secrets.',
    };
  }

  const prompt = [
    'Analyze the following REAL student academic records from CAMPUS360. Only reference the exact courses, marks, grades, and attendance percentages provided below. Never invent any marks, courses, or attendance numbers.',
    JSON.stringify({
      studentName: baseAnalysis.studentName,
      registrationNumber: baseAnalysis.registrationNumber,
      metrics: baseAnalysis.metrics,
      subjectBreakdown: baseAnalysis.subjectBreakdown,
      semesterTrend: baseAnalysis.semesterTrend,
    }),
  ].join('\n\n');

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are an academic advisor inside CAMPUS360. Produce structured, actionable, evidence-based study recommendations strictly grounded in the provided JSON academic records.',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            academicPerformance: { type: Type.STRING },
            attendanceAnalysis: { type: Type.STRING },
            subjectStrengths: { type: Type.ARRAY, items: { type: Type.STRING } },
            subjectWeaknesses: { type: Type.ARRAY, items: { type: Type.STRING } },
            improvementOpportunities: { type: Type.ARRAY, items: { type: Type.STRING } },
            studyRecommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
            revisionSchedule: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  day: { type: Type.STRING },
                  focus: { type: Type.STRING },
                  duration: { type: Type.STRING },
                },
              },
            },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as PerformanceAnalysisResult['aiInsights'];
    return { aiInsights: parsed };
  } catch (err) {
    return {
      aiInsights: null,
      errorMessage: (err as Error).message || 'Failed to generate AI performance insights.',
    };
  }
}

export function buildDeterministicPerformanceFallback(
  base: Omit<PerformanceAnalysisResult, 'aiInsights' | 'generatedAt' | 'usedFallback'>
): PerformanceAnalysisResult['aiInsights'] {
  const sortedByScore = [...base.subjectBreakdown].sort((a, b) => b.marksPercent - a.marksPercent);
  const strongest = sortedByScore.slice(0, 2);
  const weakest = [...base.subjectBreakdown]
    .sort((a, b) => a.marksPercent - b.marksPercent)
    .slice(0, 2);
  const lowAttendance = base.subjectBreakdown.filter((s) => s.attendancePercent < 75);

  return {
    summary: `${base.studentName} (${base.registrationNumber}) holds a ${base.metrics.cgpa.toFixed(2)} CGPA across ${base.metrics.gradedCourses} graded courses with ${base.metrics.attendancePercent}% overall attendance.`,
    academicPerformance:
      strongest.length > 0
        ? `Strongest recorded performance is in ${strongest.map((s) => `${s.courseCode} (${s.marksPercent}%, ${s.grade})`).join(' and ')}.`
        : 'No graded examination records are available yet.',
    attendanceAnalysis:
      lowAttendance.length > 0
        ? `Attention needed: ${lowAttendance.map((s) => `${s.courseCode} (${s.attendancePercent}%)`).join(', ')} is below the 75% institutional attendance threshold.`
        : `Overall attendance (${base.metrics.attendancePercent}%) meets the institutional minimum requirement.`,
    subjectStrengths: strongest.map((s) => `${s.courseCode} · ${s.courseTitle} (${s.marksPercent}% · Grade ${s.grade})`),
    subjectWeaknesses: weakest
      .filter((s) => s.marksPercent < 80)
      .map((s) => `${s.courseCode} · ${s.courseTitle} (${s.marksPercent}% · Attendance ${s.attendancePercent}%)`),
    improvementOpportunities: [
      ...(lowAttendance.length > 0
        ? [`Prioritize consecutive attendance in ${lowAttendance.map((s) => s.courseCode).join(', ')} to restore eligibility above 75%.`]
        : []),
      ...(weakest[0]
        ? [`Focus targeted problem sets on ${weakest[0].courseCode} (${weakest[0].marksPercent}%) prior to final assessments.`]
        : []),
      `Maintain current assignment submission rate (${base.metrics.submissionRate}%).`,
    ],
    studyRecommendations: [
      weakest[0]
        ? `Allocate 45-minute active recall blocks three times weekly for ${weakest[0].courseCode}.`
        : 'Review weekly lecture notes within 24 hours of each session.',
      'Pair past quiz mistakes with worked solutions before each lab session.',
    ],
    revisionSchedule: [
      { day: 'Monday & Wednesday', focus: weakest[0]?.courseCode || 'Core Coursework', duration: '60 mins' },
      { day: 'Tuesday & Thursday', focus: weakest[1]?.courseCode || 'Problem Sets & Labs', duration: '45 mins' },
      { day: 'Saturday', focus: 'Mock Timed Quizzes & Consolidation', duration: '90 mins' },
    ],
  };
}
