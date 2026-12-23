import { Suspense, useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { applyUpdateIfSafe, subscribeUpdate } from "@/lib/registerAppWorker";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { InstallProvider } from "@/contexts/InstallContext";
import Landing from "@/components/auth/Landing";
import VisitTracker from "@/components/analytics/VisitTracker";
import GaPageViews from "@/components/analytics/GaPageViews";
import CanonicalLink from "@/components/analytics/CanonicalLink";
import GameGate from "@/features/entitlement/GameGate";
import PlatformAudio from "@/features/platform-audio/PlatformAudio";
import AppErrorBoundary from "@/components/AppErrorBoundary";
import { lazyPage as lazy } from "@/lib/chunkRecovery";

// The hub and the open games are preloaded (second argument), so a publish during a session cannot break them.
const AppEntry = lazy(() => import("@/pages/AppEntry"), true);
const NotFound = lazy(() => import("./pages/NotFound"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Terms = lazy(() => import("./pages/Terms"));
const PlanChoice = lazy(() => import("@/pages/PlanChoice"));
const MySubscription = lazy(() => import("@/pages/MySubscription"));
const SubscriptionSummary = lazy(() => import("@/pages/SubscriptionSummary"));
const PaymentReturn = lazy(() => import("@/pages/PaymentReturn"));

const ProblemDecompositionRoute = lazy(() => import('./pages/ProblemDecompositionRoute'), true);
const GameRoute = lazy(() => import('./pages/GameRoute'), true);
const RewardDecisionRoute = lazy(() => import('./pages/RewardDecisionRoute'));
const BehindTheDotsRoute = lazy(() => import('./pages/BehindTheDotsRoute'));
const CrackTheCodeRoute = lazy(() => import('./pages/CrackTheCodeRoute'));
const DecisionMatrixRoute = lazy(() => import('./pages/DecisionMatrixRoute'));
const InvestigationFileRoute = lazy(() => import('./pages/InvestigationFileRoute'));
const ProfitParadoxRoute = lazy(() => import('./pages/ProfitParadoxRoute'));
const TrainingEvaluationRoute = lazy(() => import('./pages/TrainingEvaluationRoute'), true);
const AdminPayments = lazy(() => import('./pages/AdminPayments'));
const AdminShell = lazy(() => import('./features/admin/AdminShell'));
const AdminOverview = lazy(() => import('./features/admin/pages/OverviewPage'));
const AdminUsers = lazy(() => import('./features/admin/pages/UsersPage'));
const AdminUserProfile = lazy(() => import('./features/admin/pages/UserProfilePage'));
const AdminGames = lazy(() => import('./features/admin/pages/GamesPage'));
const AdminVideos = lazy(() => import('./features/admin/pages/VideosPage'));
const AdminVisits = lazy(() => import('./features/admin/pages/VisitsPage'));
const AdminFeedbackPage = lazy(() => import('./features/admin/pages/FeedbackPage'));
const queryClient = new QueryClient();

const RequireProfile = ({ children }: { children: React.ReactNode }) => {
  const { user, loading, profile } = useAuth();
  // Only block on the first load for this user; background refreshes keep the game mounted.
  if (loading && !(user && profile)) return <div className="auth-theme flex min-h-[100dvh] items-center justify-center bg-background text-muted-foreground">جاري التحميل...</div>;
  if (!user) return <Navigate to="/" replace />;
  return <>{children}</>;
};
/** Applies a pending installed-app update whenever the player is outside /play. */
/** Resets the page error screen when the player moves to another route. */
const RouteBoundary = ({ children }: { children: React.ReactNode }) => <AppErrorBoundary resetKey={useLocation().pathname}>{children}</AppErrorBoundary>;
const UpdateGate = () => {
  const { pathname } = useLocation();
  useEffect(() => { applyUpdateIfSafe(); }, [pathname]);
  useEffect(() => subscribeUpdate(() => { applyUpdateIfSafe(); }), []);
  return null;
};
const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster /><Sonner />
      <BrowserRouter><GaPageViews /><CanonicalLink /><UpdateGate /><PlatformAudio /><AuthProvider><VisitTracker /><InstallProvider><RouteBoundary>
        <Suspense fallback={<div className="auth-theme flex min-h-[100dvh] items-center justify-center bg-background text-muted-foreground">جاري التحميل...</div>}>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Landing />} />
            <Route path="/signup" element={<Landing />} />
            <Route path="/forgot-password" element={<Landing />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/app" element={<AppEntry />} />
            <Route path="/plans" element={<PlanChoice />} />
            <Route path="/plans/choose" element={<Navigate to="/plans" replace />} />
            <Route path="/subscription" element={<MySubscription />} />
            <Route path="/subscription/return" element={<PaymentReturn />} />
            {/* Paymob dashboard redirect alias; display-only, never grants access. */}
            <Route path="/checkout/paymob/payment/success" element={<PaymentReturn />} />
            <Route path="/api/acceptance/post_pay" element={<PaymentReturn />} />
            <Route path="/subscription/summary" element={<RequireProfile><SubscriptionSummary /></RequireProfile>} />
            <Route path="/setup" element={<Navigate to="/app" replace />} />
            <Route path="/profile/work" element={<Navigate to="/app" replace />} />
            <Route path="/play" element={<RequireProfile><GameRoute /></RequireProfile>} />
            <Route path="/games/problem-decomposition" element={<RequireProfile><ProblemDecompositionRoute /></RequireProfile>} />
            <Route path="/games/training-evaluation" element={<RequireProfile><TrainingEvaluationRoute /></RequireProfile>} />
            <Route path="/games/reward-decision" element={<RequireProfile><GameGate game="reward-decision"><RewardDecisionRoute /></GameGate></RequireProfile>} />
            <Route path="/games/behind-the-dots" element={<RequireProfile><GameGate game="behind-the-dots"><BehindTheDotsRoute /></GameGate></RequireProfile>} />
            <Route path="/games/crack-the-code" element={<RequireProfile><GameGate game="crack-the-code"><CrackTheCodeRoute /></GameGate></RequireProfile>} />
            <Route path="/games/decision-matrix" element={<RequireProfile><GameGate game="decision-matrix"><DecisionMatrixRoute /></GameGate></RequireProfile>} />
            <Route path="/games/investigation-file" element={<RequireProfile><GameGate game="investigation-file"><InvestigationFileRoute /></GameGate></RequireProfile>} />
            <Route path="/games/profit-paradox" element={<RequireProfile><GameGate game="profit-paradox"><ProfitParadoxRoute /></GameGate></RequireProfile>} />
            <Route path="/admin/payments" element={<AdminPayments />} />
            <Route path="/admin" element={<AdminShell />}>
              <Route index element={<AdminOverview />} />
              <Route path="users" element={<AdminUsers />} />
              <Route path="users/:id" element={<AdminUserProfile />} />
              <Route path="games" element={<AdminGames />} />
              <Route path="videos" element={<AdminVideos />} />
              <Route path="visits" element={<AdminVisits />} />
              <Route path="feedback" element={<AdminFeedbackPage />} />
            </Route>
            {/* Retired admin and event addresses lead to the new dashboard or the platform. */}
            {["/admin/login", "/admin/stats", "/admin/board-9k2x", "/admin/event-dashboard", "/admin/event-arena"].map((path) => <Route key={path} path={path} element={<Navigate to="/admin" replace />} />)}
            {["/event/arena", "/event/offer"].map((path) => <Route key={path} path={path} element={<Navigate to="/app" replace />} />)}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </RouteBoundary></InstallProvider></AuthProvider></BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);
export default App;
