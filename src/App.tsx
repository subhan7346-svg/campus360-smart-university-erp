/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import LandingPage from './pages/LandingPage';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './pages/AuthPages';
import DashboardLayout from './layouts/DashboardLayout';
import DashboardPage from './pages/DashboardPage';
import StudentsPage from './pages/StudentsPage';
import { CoursesPage, DepartmentsPage, FacultyPage } from './pages/FacultyAndAcademicPage';
import { AttendancePage, TimetablePage } from './pages/AttendanceAndTimetablePage';
import { AssignmentsPage, ExaminationsPage } from './pages/AssignmentsAndExamsPage';
import { FeesPage, LibraryPage } from './pages/FeesAndLibraryPage';
import { AIAssistantPage, AIAnalyzerPage } from './pages/AIAssistantAndAnalyzerPage';
import { AnnouncementsPage, ReportsPage } from './pages/AnnouncementsAndReportsPage';
import { ProfilePage, SettingsPage } from './pages/SettingsAndProfilePage';
import type { UserRole } from './types/campus';

function ProtectedRoute({
  children,
  allowedRoles,
}: {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-xs font-medium text-slate-500 dark:bg-slate-950">
        Verifying CAMPUS360 session...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster position="top-right" toastOptions={{ duration: 3500 }} />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />

          <Route
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route
              path="/students"
              element={
                <ProtectedRoute allowedRoles={['super_admin', 'university_admin', 'faculty']}>
                  <StudentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/faculty"
              element={
                <ProtectedRoute allowedRoles={['super_admin', 'university_admin']}>
                  <FacultyPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/departments"
              element={
                <ProtectedRoute allowedRoles={['super_admin', 'university_admin']}>
                  <DepartmentsPage />
                </ProtectedRoute>
              }
            />
            <Route path="/courses" element={<CoursesPage />} />
            <Route path="/attendance" element={<AttendancePage />} />
            <Route path="/timetable" element={<TimetablePage />} />
            <Route path="/assignments" element={<AssignmentsPage />} />
            <Route path="/examinations" element={<ExaminationsPage />} />
            <Route
              path="/fees"
              element={
                <ProtectedRoute allowedRoles={['super_admin', 'university_admin', 'student']}>
                  <FeesPage />
                </ProtectedRoute>
              }
            />
            <Route path="/library" element={<LibraryPage />} />
            <Route path="/ai-assistant" element={<AIAssistantPage />} />
            <Route path="/ai-analyzer" element={<AIAnalyzerPage />} />
            <Route path="/announcements" element={<AnnouncementsPage />} />
            <Route
              path="/reports"
              element={
                <ProtectedRoute allowedRoles={['super_admin', 'university_admin', 'faculty']}>
                  <ReportsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings"
              element={
                <ProtectedRoute allowedRoles={['super_admin', 'university_admin']}>
                  <SettingsPage />
                </ProtectedRoute>
              }
            />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
