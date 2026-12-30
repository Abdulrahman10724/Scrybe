// Route-level code splitting. Each page is its own chunk; heavy dependencies
// (Konva for the canvas and replay, motion for the landing page) only load
// with the routes that use them.
//
// The loaders are plain functions so they can also be called to prefetch a
// chunk before navigation (the browser caches the module; React.lazy then
// renders without a loading flash).

export const loadLandingPage = () => import("../pages/LandingPage");
export const loadLoginPage = () => import("../pages/LoginPage");
export const loadRegisterPage = () => import("../pages/RegisterPage");
export const loadForgotPasswordPage = () => import("../pages/ForgotPasswordPage");
export const loadResetPasswordPage = () => import("../pages/ResetPasswordPage");
export const loadAcceptInvitationPage = () => import("../pages/AcceptInvitationPage");
export const loadVerifyEmailPage = () => import("../pages/VerifyEmailPage");
export const loadVerifyRequiredPage = () => import("../pages/VerifyRequiredPage");
export const loadDashboardPage = () => import("../pages/DashboardPage");
export const loadWorkspacePage = () => import("../pages/WorkspacePage");
export const loadCanvasPage = () => import("../pages/CanvasPage");
export const loadTaskBoardPage = () => import("../pages/TaskBoardPage");
export const loadChatPage = () => import("../pages/ChatPage");
export const loadMembersPage = () => import("../pages/MembersPage");
export const loadHistoryPage = () => import("../pages/HistoryPage");
export const loadSettingsPage = () => import("../pages/SettingsPage");
export const loadNotFoundPage = () => import("../pages/NotFoundPage");

// Dashboard -> workspace -> canvas is the main path: start downloading the
// workspace shell and the canvas (with Konva) when the user points at or
// focuses a workspace card.
let workspacePrefetched = false;
export const prefetchWorkspaceRoute = () => {
  if (workspacePrefetched) return;
  workspacePrefetched = true;
  loadWorkspacePage().catch(() => {
    workspacePrefetched = false;
  });
  loadCanvasPage().catch(() => {
    workspacePrefetched = false;
  });
};
