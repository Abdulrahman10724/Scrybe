import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import ProtectedRoute from "./ProtectedRoute";
import RouteFallback from "./RouteFallback";
import {
  loadAcceptInvitationPage,
  loadCanvasPage,
  loadChatPage,
  loadDashboardPage,
  loadForgotPasswordPage,
  loadHistoryPage,
  loadLandingPage,
  loadLoginPage,
  loadMembersPage,
  loadRegisterPage,
  loadResetPasswordPage,
  loadSettingsPage,
  loadTaskBoardPage,
  loadVerifyEmailPage,
  loadVerifyRequiredPage,
  loadWorkspacePage,
} from "./lazyPages";

// Every page is a separate chunk (see lazyPages.js).
const LandingPage = lazy(loadLandingPage);
const LoginPage = lazy(loadLoginPage);
const RegisterPage = lazy(loadRegisterPage);
const ForgotPasswordPage = lazy(loadForgotPasswordPage);
const ResetPasswordPage = lazy(loadResetPasswordPage);
const AcceptInvitationPage = lazy(loadAcceptInvitationPage);
const VerifyEmailPage = lazy(loadVerifyEmailPage);
const VerifyRequiredPage = lazy(loadVerifyRequiredPage);
const DashboardPage = lazy(loadDashboardPage);
const WorkspacePage = lazy(loadWorkspacePage);
const CanvasPage = lazy(loadCanvasPage);
const TaskBoardPage = lazy(loadTaskBoardPage);
const ChatPage = lazy(loadChatPage);
const MembersPage = lazy(loadMembersPage);
const HistoryPage = lazy(loadHistoryPage);
const SettingsPage = lazy(loadSettingsPage);

// Nested workspace tabs suspend inside the workspace shell, so the nav and
// header stay on screen while a tab's chunk loads.
const tab = (element) => <Suspense fallback={<RouteFallback inline />}>{element}</Suspense>;

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          {/* Landing page */}
          <Route path="/" element={<LandingPage />} />

          {/* Public Routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/invite/:token" element={<AcceptInvitationPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/verify-required" element={<VerifyRequiredPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          {/* Dashboard Route */}
          <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />

          {/* Workspace Scoped Routes */}
          <Route path="/workspace/:id" element={<ProtectedRoute><WorkspacePage /></ProtectedRoute>}>
            <Route index element={<Navigate to="canvas" replace />} />
            <Route path="canvas" element={tab(<CanvasPage />)} />
            <Route path="tasks" element={tab(<TaskBoardPage />)} />
            <Route path="chat" element={tab(<ChatPage />)} />
            <Route path="members" element={tab(<MembersPage />)} />
            <Route path="history" element={tab(<HistoryPage />)} />
            <Route path="settings" element={tab(<SettingsPage />)} />
          </Route>

          {/* Catch-all route -> redirect to landing */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
