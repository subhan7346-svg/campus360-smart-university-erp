import { Router } from 'express';
import { z } from 'zod';
import { getDb, saveDb } from '../db/store.ts';
import { type AuthenticatedRequest, requireAuth } from '../middleware/auth.ts';
import {
  type AssistantMode,
  buildDeterministicPerformanceFallback,
  buildSampleAssistantFallback,
  generateAcademicAssistantReply,
  generatePerformanceInsightsWithGemini,
} from '../services/geminiService.ts';
import type { PerformanceAnalysisResult } from '../../types/campus.ts';

const router = Router();

const chatSchema = z.object({
  conversationId: z.string().optional(),
  prompt: z.string().min(1).max(6000),
  subject: z.string().default('General University Studies'),
  difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']).default('Intermediate'),
  mode: z.enum(['qa', 'summarize', 'notes', 'mcq', 'quiz', 'flashcards', 'code', 'strategy']).default('qa'),
  useOfflineSample: z.boolean().optional(),
});

router.get('/conversations', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const list = db.aiConversations
    .filter((c) => c.userId === req.authUser!.id)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  res.json({ conversations: list });
});

router.delete('/conversations/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const idx = db.aiConversations.findIndex((c) => c.id === req.params.id && c.userId === req.authUser!.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Conversation not found.' });
    return;
  }
  db.aiConversations.splice(idx, 1);
  saveDb();
  res.json({ ok: true });
});

router.post('/chat', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = chatSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid academic prompt.' });
    return;
  }

  const { conversationId, prompt, subject, difficulty, mode, useOfflineSample } = parsed.data;
  const db = getDb();

  let conversation = conversationId
    ? db.aiConversations.find((c) => c.id === conversationId && c.userId === req.authUser!.id)
    : undefined;

  const history = conversation ? conversation.messages.map((m) => ({ role: m.role, content: m.content })) : [];

  let replyText = '';
  let isOfflineFallback = false;

  if (useOfflineSample) {
    replyText = buildSampleAssistantFallback({
      prompt,
      subject,
      difficulty,
      mode: mode as AssistantMode,
    });
    isOfflineFallback = true;
  } else {
    const result = await generateAcademicAssistantReply({
      prompt,
      subject,
      difficulty,
      mode: mode as AssistantMode,
      history,
    });
    if (result.errorMessage) {
      res.status(503).json({
        error: result.errorMessage,
        canUseOfflineSample: true,
      });
      return;
    }
    replyText = result.text;
  }

  const now = new Date().toISOString();
  const userMsg = {
    id: `msg-${Date.now()}-u`,
    role: 'user' as const,
    content: prompt,
    mode,
    createdAt: now,
  };
  const aiMsg = {
    id: `msg-${Date.now()}-a`,
    role: 'assistant' as const,
    content: replyText,
    mode,
    createdAt: now,
    isOfflineFallback,
  };

  if (!conversation) {
    conversation = {
      id: `ai-conv-${Date.now()}`,
      userId: req.authUser!.id,
      title: prompt.length > 48 ? `${prompt.slice(0, 48)}...` : prompt,
      subject,
      difficulty,
      messages: [userMsg, aiMsg],
      updatedAt: now,
    };
    db.aiConversations.unshift(conversation);
  } else {
    conversation.subject = subject;
    conversation.difficulty = difficulty;
    conversation.messages.push(userMsg, aiMsg);
    conversation.updatedAt = now;
  }

  saveDb();
  res.json({ conversation, reply: aiMsg });
});

router.post('/performance-analysis', requireAuth, async (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const user = req.authUser!;
  let targetStudentId = typeof req.body?.studentId === 'string' ? req.body.studentId : undefined;
  const allowOfflineFallback = Boolean(req.body?.useOfflineSample);

  if (user.role === 'student') {
    const ownStudent = db.students.find((s) => s.userId === user.id);
    if (!ownStudent) {
      res.status(404).json({ error: 'Student academic profile not found.' });
      return;
    }
    targetStudentId = ownStudent.id;
  } else if (!targetStudentId) {
    targetStudentId = db.students[0]?.id;
  }

  const student = db.students.find((s) => s.id === targetStudentId);
  if (!student) {
    res.status(404).json({ error: 'Student record not found.' });
    return;
  }

  // Faculty can only analyze students enrolled in their assigned courses
  if (user.role === 'faculty') {
    const fac = db.faculty.find((f) => f.userId === user.id);
    const facCourses = new Set(fac?.assignedCourseIds || []);
    const isEnrolledInFacultyCourse = db.enrollments.some(
      (e) => e.studentId === student.id && facCourses.has(e.courseId)
    );
    if (!isEnrolledInFacultyCourse) {
      res.status(403).json({ error: 'You may only analyze students enrolled in your assigned courses.' });
      return;
    }
  }

  const studentResults = db.results.filter((r) => r.studentId === student.id && r.published);
  const studentAttendance = db.attendance.filter((a) => a.studentId === student.id);
  const studentEnrollments = db.enrollments.filter((e) => e.studentId === student.id);
  const studentCourseIds = new Set([
    ...studentEnrollments.map((e) => e.courseId),
    ...studentResults.map((r) => r.courseId),
  ]);

  let weightedPoints = 0;
  let totalCredits = 0;
  for (const r of studentResults) {
    const crs = db.courses.find((c) => c.id === r.courseId);
    const credits = crs?.creditHours || 3;
    weightedPoints += r.gradePoints * credits;
    totalCredits += credits;
  }
  const cgpa = totalCredits > 0 ? Math.round((weightedPoints / totalCredits) * 100) / 100 : 0;

  const totalAtt = studentAttendance.length;
  const presentAtt = studentAttendance.filter((a) => a.status === 'present' || a.status === 'late').length;
  const attendancePercent = totalAtt > 0 ? Math.round((presentAtt / totalAtt) * 100) : 100;

  const relevantAssignments = db.assignments.filter((a) => studentCourseIds.has(a.courseId));
  const submittedCount = relevantAssignments.filter((a) =>
    db.submissions.some((s) => s.assignmentId === a.id && s.studentId === student.id)
  ).length;
  const submissionRate =
    relevantAssignments.length > 0 ? Math.round((submittedCount / relevantAssignments.length) * 100) : 100;

  const subjectBreakdown = Array.from(studentCourseIds).map((courseId) => {
    const crs = db.courses.find((c) => c.id === courseId);
    const resItem = studentResults.find((r) => r.courseId === courseId);
    const attItems = studentAttendance.filter((a) => a.courseId === courseId);
    const attPresent = attItems.filter((a) => a.status === 'present' || a.status === 'late').length;
    const attPct = attItems.length > 0 ? Math.round((attPresent / attItems.length) * 100) : 100;
    const marksPct = resItem && resItem.totalMarks > 0 ? Math.round((resItem.obtainedMarks / resItem.totalMarks) * 100) : 0;

    return {
      courseCode: crs?.code || courseId,
      courseTitle: crs?.title || 'Course',
      marksPercent: marksPct,
      grade: resItem?.grade || 'In Progress',
      attendancePercent: attPct,
    };
  });

  const semesterMap = new Map<number, { points: number; credits: number }>();
  for (const r of studentResults) {
    const crs = db.courses.find((c) => c.id === r.courseId);
    const credits = crs?.creditHours || 3;
    const prev = semesterMap.get(r.semester) || { points: 0, credits: 0 };
    semesterMap.set(r.semester, { points: prev.points + r.gradePoints * credits, credits: prev.credits + credits });
  }
  const semesterTrend = Array.from(semesterMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([sem, vals]) => ({
      semester: `Sem ${sem}`,
      gpa: vals.credits > 0 ? Math.round((vals.points / vals.credits) * 100) / 100 : 0,
      attendance: attendancePercent,
    }));

  // Transparent deterministic composite score from real records
  const performanceScore = Math.round(((cgpa / 4) * 60 + (attendancePercent / 100) * 25 + (submissionRate / 100) * 15) * 10) / 10;

  const basePayload = {
    studentId: student.id,
    studentName: student.name,
    registrationNumber: student.registrationNumber,
    metrics: {
      cgpa,
      attendancePercent,
      completedCredits: totalCredits,
      gradedCourses: studentResults.length,
      submissionRate,
      performanceScore,
    },
    subjectBreakdown,
    semesterTrend,
  };

  let aiInsights: PerformanceAnalysisResult['aiInsights'];
  let usedFallback = false;

  if (allowOfflineFallback) {
    aiInsights = buildDeterministicPerformanceFallback(basePayload);
    usedFallback = true;
  } else {
    const geminiResult = await generatePerformanceInsightsWithGemini(basePayload);
    if (geminiResult.aiInsights) {
      aiInsights = geminiResult.aiInsights;
    } else {
      // Return real metrics alongside explicit error notice so client can show metrics & offer sample fallback
      res.status(503).json({
        error: geminiResult.errorMessage || 'Gemini AI service unavailable.',
        canUseOfflineSample: true,
        baseAnalysis: basePayload,
      });
      return;
    }
  }

  const finalResult: PerformanceAnalysisResult = {
    ...basePayload,
    aiInsights,
    generatedAt: new Date().toISOString(),
    usedFallback,
  };

  res.json(finalResult);
});

export default router;
