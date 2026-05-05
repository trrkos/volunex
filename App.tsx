import React, { Suspense, useEffect } from 'react';
import { HashRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Navbar, Footer } from './components/ui/Layouts';
import { setOnUnauthorized } from './api';
import { useAppStore } from './store';
import { loadMapPage, preloadMapPage } from './utils/routePreload';

/** Только для отладки: true отключает приложение и показывает «APP WORKING». В продакшене всегда false. */
const DEBUG_MINIMAL_APP = false;

function TestApp() {
  return (
    <div style={{ color: 'red', fontSize: '40px' }}>
      APP WORKING
    </div>
  );
}
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { ErrorBoundary, PageLoader, ToastViewport } from './components/ui';
import { UserRole, UserStatus } from './types';
import { ChatAssistant } from './src/components/assistant/ChatAssistant';
import { CrisisAlert } from './src/components/crisis/CrisisAlert';
import { useKeyboardShortcuts } from './src/hooks/useKeyboardShortcuts';
import { useDarkMode } from './src/hooks/useDarkMode';
import { KeyboardShortcutsModal } from './src/components/ui/KeyboardShortcutsModal';
import { LandingPage } from './components/Landing';
import { LoginPage, SignupPage, ForgotPasswordPage, ResetPasswordPage } from './components/Auth';
import { NotFoundPage } from './components/NotFound';

const OpportunitiesPage = React.lazy(() =>
  import('./components/Opportunities').then((m) => ({ default: m.OpportunitiesPage }))
);
const OpportunityDetailsPage = React.lazy(() =>
  import('./components/OpportunityDetails').then((m) => ({ default: m.OpportunityDetailsPage }))
);
const ApplyPage = React.lazy(() =>
  import('./components/Apply').then((m) => ({ default: m.ApplyPage }))
);
const Dashboard = React.lazy(() =>
  import('./components/Dashboard').then((m) => ({ default: m.Dashboard }))
);
const SuspendedPage = React.lazy(() =>
  import('./components/SuspendedPage').then((m) => ({ default: m.SuspendedPage }))
);
const SettingsPage = React.lazy(() =>
  import('./components/Settings').then((m) => ({ default: m.SettingsPage }))
);
const CreateEventPage = React.lazy(() =>
  import('./components/CreateEvent').then((m) => ({ default: m.CreateEventPage }))
);
const MyProjectsPage = React.lazy(() =>
  import('./components/MyProjects').then((m) => ({ default: m.MyProjectsRedirectPage }))
);
const MyApplicationsPage = React.lazy(() =>
  import('./components/MyProjects').then((m) => ({ default: m.MyApplicationsPage }))
);
const MyInitiativesPage = React.lazy(() =>
  import('./components/MyProjects').then((m) => ({ default: m.MyInitiativesPage }))
);
const MessagesPage = React.lazy(() =>
  import('./components/Messages').then((m) => ({ default: m.MessagesPage }))
);
const ManageApplicantsPage = React.lazy(() =>
  import('./components/ManageApplicants').then((m) => ({ default: m.ManageApplicantsPage }))
);
const OrgVerificationPage = React.lazy(() =>
  import('./components/OrgVerification').then((m) => ({ default: m.OrgVerificationPage }))
);
const OrgTeamPage = React.lazy(() =>
  import('./components/OrgTeam').then((m) => ({ default: m.OrgTeamPage }))
);
const JoinOrgPage = React.lazy(() =>
  import('./components/OrgTeam').then((m) => ({ default: m.JoinOrgPage }))
);
const OnboardingWizard = React.lazy(() =>
  import('./src/pages/onboarding/OnboardingWizard').then((m) => ({ default: m.OnboardingWizard }))
);
const OrgInboxPage = React.lazy(() =>
  import('./components/OrgInbox').then((m) => ({ default: m.OrgInboxPage }))
);
const OrgStatsPage = React.lazy(() =>
  import('./components/OrgStatsPage').then((m) => ({ default: m.OrgStatsPage }))
);
const OrganizerFlowPage = React.lazy(() =>
  import('./components/OrganizerFlowPage').then((m) => ({ default: m.OrganizerFlowPage }))
);
const ModerationPage = React.lazy(() =>
  import('./components/Moderation').then((m) => ({ default: m.ModerationPage }))
);
const ProfilePublicPage = React.lazy(() =>
  import('./components/ProfilePublic').then((m) => ({ default: m.ProfilePublicPage }))
);
const ProfileMePage = React.lazy(() =>
  import('./components/ProfileMe').then((m) => ({ default: m.ProfileMePage }))
);
const HoursCertificatesPage = React.lazy(() =>
  import('./components/HoursCertificates').then((m) => ({ default: m.HoursCertificatesPage }))
);
const VolunteerCompletedPage = React.lazy(() =>
  import('./components/VolunteerCompleted').then((m) => ({ default: m.VolunteerCompletedPage }))
);
const VolunteerLeaderboardPage = React.lazy(() =>
  import('./components/VolunteerLeaderboard').then((m) => ({ default: m.VolunteerLeaderboardPage }))
);
const JourneyPage = React.lazy(() =>
  import('./src/pages/volunteer/JourneyPage').then((m) => ({ default: m.JourneyPage }))
);
const RecommendationsPage = React.lazy(() =>
  import('./components/Recommendations').then((m) => ({ default: m.RecommendationsPage }))
);
const AchievementsPage = React.lazy(() =>
  import('./components/AchievementsPage').then((m) => ({ default: m.AchievementsPage }))
);
const MapPage = React.lazy(loadMapPage);
const TermsPage = React.lazy(() =>
  import('./components/TermsPage').then((m) => ({ default: m.TermsPage }))
);
const PrivacyPage = React.lazy(() =>
  import('./components/PrivacyPage').then((m) => ({ default: m.PrivacyPage }))
);
const ForbiddenPage = React.lazy(() =>
  import('./components/Forbidden').then((m) => ({ default: m.ForbiddenPage }))
);
const AdminLayout = React.lazy(() =>
  import('./components/admin/AdminLayout').then((m) => ({ default: m.AdminLayout }))
);
const AdminHomePage = React.lazy(() =>
  import('./components/admin/AdminPages').then((m) => ({ default: m.AdminHomePage }))
);
const AdminUsersPage = React.lazy(() =>
  import('./components/admin/AdminPages').then((m) => ({ default: m.AdminUsersPage }))
);
const AdminSettingsPage = React.lazy(() =>
  import('./components/admin/AdminPages').then((m) => ({ default: m.AdminSettingsPage }))
);
const AdminAuditPage = React.lazy(() =>
  import('./components/admin/AdminPages').then((m) => ({ default: m.AdminAuditPage }))
);
const AdminAnalyticsPage = React.lazy(() =>
  import('./components/admin/AdminPages').then((m) => ({ default: m.AdminAnalyticsPage }))
);
const AdminExportPage = React.lazy(() =>
  import('./components/admin/AdminPages').then((m) => ({ default: m.AdminExportPage }))
);
const AdminModerationSection = React.lazy(() =>
  import('./components/admin/AdminPages').then((m) => ({ default: m.AdminModerationSection }))
);
const AdminModerationSettingsPage = React.lazy(() =>
  import('./components/admin/AdminPages').then((m) => ({ default: m.AdminModerationSettingsPage }))
);
const ModerationStatsPage = React.lazy(() =>
  import('./components/ModerationStatsPage').then((m) => ({ default: m.ModerationStatsPage }))
);
const MyReportsPage = React.lazy(() =>
  import('./components/MyReportsPage').then((m) => ({ default: m.MyReportsPage }))
);
const ModerationMyActionsPage = React.lazy(() =>
  import('./components/ModerationMyActionsPage').then((m) => ({ default: m.ModerationMyActionsPage }))
);
const AdminOrgVerificationPage = React.lazy(() =>
  import('./components/admin/AdminOrgVerification').then((m) => ({ default: m.AdminOrgVerificationPage }))
);
const AbTestPage = React.lazy(() =>
  import('./components/admin/AbTestPage').then((m) => ({ default: m.AbTestPage }))
);
const CertificateVerifyPage = React.lazy(() =>
  import('./components/CertificateVerifyPage').then((m) => ({ default: m.CertificateVerifyPage }))
);
const SearchPage = React.lazy(() =>
  import('./components/SearchPage').then((m) => ({ default: m.SearchPage }))
);
const AdminRealtimeAnalyticsPage = React.lazy(() =>
  import('./components/admin/AdminPages').then((m) => ({ default: m.AdminRealtimeAnalyticsPage }))
);
const AdminPerformancePage = React.lazy(() =>
  import('./components/admin/AdminPages').then((m) => ({ default: m.AdminPerformancePage }))
);
const AdminESGReportPage = React.lazy(() =>
  import('./src/pages/admin/ESGReportPage').then((m) => ({ default: m.ESGReportPage }))
);
const DNATestPage = React.lazy(() => import('./src/pages/volunteer/DNATestPage'));
const ChallengesPage = React.lazy(() => import('./src/pages/volunteer/ChallengesPage'));
const CrisisPage = React.lazy(() => import('./src/pages/crisis/CrisisPage'));
const CrisisDetailPage = React.lazy(() => import('./src/pages/crisis/CrisisDetailPage'));
const MissionControlPage = React.lazy(() => import('./src/pages/crisis/MissionControlPage'));
const MentorshipPage = React.lazy(() => import('./src/pages/volunteer/MentorshipPage'));
const StoriesPage = React.lazy(() => import('./src/pages/StoriesPage'));
const MarketplacePage = React.lazy(() => import('./src/pages/marketplace/MarketplacePage'));
const CalendarPage = React.lazy(() => import('./src/pages/volunteer/CalendarPage'));
const GroupsPage = React.lazy(() => import('./src/pages/volunteer/GroupsPage'));

const ESG_FEATURE_ENABLED = (import.meta.env.VITE_FEATURE_ESG ?? '').toLowerCase() === 'true';

// Scroll to top wrapper
const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

const ProtectedRoute: React.FC<{ children: React.ReactElement }> = ({ children }) => {
    const { currentUser } = useAppStore();
    if (!currentUser) return <Navigate to="/login" replace />;
    const status = currentUser.status ?? UserStatus.ACTIVE;
    if (status === UserStatus.SUSPENDED || status === UserStatus.DELETED) {
        return <Navigate to="/suspended" replace />;
    }
    return children;
};

const RoleRoute: React.FC<{ children: React.ReactElement; allow: UserRole[]; fallbackTo?: string }> = ({ children, allow, fallbackTo }) => {
  const { currentUser } = useAppStore();
  if (!currentUser) return <Navigate to="/login" replace />;
  const status = currentUser.status ?? UserStatus.ACTIVE;
  if (status === UserStatus.SUSPENDED || status === UserStatus.DELETED) {
    return <Navigate to="/suspended" replace />;
  }
  if (!allow.includes(currentUser.role)) {
    return <Navigate to={fallbackTo ?? '/403'} replace />;
  }
  return children;
};

const App: React.FC = () => {
  const { isLoading, currentUser, listOpportunities, loadApplications } = useAppStore();
  const location = useLocation();
  const { shortcutsModalOpen, closeShortcutsModal } = useKeyboardShortcuts();
  const currentUserId = currentUser?.id;
  const currentUserRole = currentUser?.role;
  useDarkMode();

  useEffect(() => {
    setOnUnauthorized(() => useAppStore.getState().logout());
  }, []);

  useEffect(() => {
    if (!currentUserId || currentUserRole !== UserRole.VOLUNTEER) return;
    void listOpportunities({ page: { limit: 100, cursor: null } });
    void loadApplications({ volunteerId: currentUserId, page: { limit: 100 } });
  }, [currentUserId, currentUserRole, listOpportunities, loadApplications]);

  useEffect(() => {
    if (location.pathname === '/map') return;

    const win = window as Window & {
      requestIdleCallback?: (
        callback: () => void,
        options?: { timeout?: number }
      ) => number;
      cancelIdleCallback?: (handle: number) => void;
    };
    const handle = win.requestIdleCallback
      ? win.requestIdleCallback(() => preloadMapPage(), { timeout: 3000 })
      : window.setTimeout(preloadMapPage, 1600);

    return () => {
      if (win.cancelIdleCallback && win.requestIdleCallback) {
        win.cancelIdleCallback(handle);
      } else {
        window.clearTimeout(handle);
      }
    };
  }, [location.pathname]);

  // Pages where the marketing footer should NOT be visible
  const hideFooterRoutes = ['/app', '/volunteer', '/org', '/admin', '/moderator', '/moderation', '/hours', '/recommendations', '/achievements', '/org/verification', '/settings', '/create-event', '/my-projects', '/my-applications', '/my-initiatives', '/messages', '/me', '/profile', '/forgot-password', '/reset-password', '/suspended', '/volunteer/dna', '/volunteer/calendar', '/volunteer/groups', '/crisis', '/mentorship', '/challenges'];
  const shouldHideFooter = hideFooterRoutes.some(route => location.pathname.startsWith(route));

  return (
      <MotionConfig reducedMotion="user">
        <div className={`font-sans text-stone-900 dark:text-gray-100 bg-stone-100 dark:bg-gray-950 min-h-screen app-shell selection:bg-stone-200 selection:text-stone-900 dark:selection:bg-gray-700 dark:selection:text-gray-100 transition-colors duration-200 ${isLoading ? 'opacity-50 pointer-events-none' : ''}`}>
          <Navbar />
          <ToastViewport />
          
          <ErrorBoundary>
            <Suspense fallback={<PageLoader />}>
              <AnimatePresence mode="wait">
                  <Routes location={location}>
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/opportunities" element={<OpportunitiesPage />} />
                  <Route path="/stories" element={<StoriesPage />} />
                  <Route path="/opportunities/:id" element={<OpportunityDetailsPage />} />
                  <Route
                    path="/opportunities/:id/apply"
                    element={
                      <RoleRoute allow={[UserRole.VOLUNTEER]}>
                        <ApplyPage />
                      </RoleRoute>
                    }
                  />
                  <Route path="/map" element={<MapPage />} />
                  <Route path="/terms" element={<TermsPage />} />
                  <Route path="/privacy" element={<PrivacyPage />} />
                  <Route path="/profile/:id" element={<ProfilePublicPage />} />
                  <Route
                    path="/onboarding"
                    element={
                      <RoleRoute allow={[UserRole.VOLUNTEER, UserRole.ORGANIZER]}>
                        <OnboardingWizard />
                      </RoleRoute>
                    }
                  />
                  
                  {/* Auth Routes */}
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/signup" element={<SignupPage />} />
                  <Route path="/register" element={<SignupPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/reset-password" element={<ResetPasswordPage />} />
                  <Route path="/suspended" element={<SuspendedPage />} />
                  
                  {/* Protected App Routes */}
                  <Route
                    path="/app"
                    element={
                      <RoleRoute allow={[UserRole.VOLUNTEER]}>
                        <Dashboard />
                      </RoleRoute>
                    }
                  />
                  <Route
                    path="/app/completed"
                    element={
                      <RoleRoute allow={[UserRole.VOLUNTEER]}>
                        <VolunteerCompletedPage />
                      </RoleRoute>
                    }
                  />
                  <Route
                    path="/app/leaderboard"
                    element={
                      <RoleRoute allow={[UserRole.VOLUNTEER, UserRole.ORGANIZER, UserRole.ADMIN, UserRole.MODERATOR]}>
                        <VolunteerLeaderboardPage />
                      </RoleRoute>
                    }
                  />
                  <Route
                    path="/app/journey"
                    element={
                      <RoleRoute allow={[UserRole.VOLUNTEER]}>
                        <JourneyPage />
                      </RoleRoute>
                    }
                  />
                  <Route
                    path="/volunteer/journey"
                    element={
                      <RoleRoute allow={[UserRole.VOLUNTEER]}>
                        <JourneyPage />
                      </RoleRoute>
                    }
                  />
                  <Route
                    path="/org"
                    element={
                      <RoleRoute allow={[UserRole.ORGANIZER]}>
                        <Dashboard />
                      </RoleRoute>
                    }
                  />
                  <Route
                    path="/org/flow"
                    element={
                      <RoleRoute allow={[UserRole.ORGANIZER]}>
                        <OrganizerFlowPage />
                      </RoleRoute>
                    }
                  />

                  <Route
                    path="/org/opportunities/:id/applicants"
                    element={
                      <RoleRoute allow={[UserRole.ORGANIZER]}>
                        <ManageApplicantsPage />
                      </RoleRoute>
                    }
                  />

                  <Route
                    path="/org/team"
                    element={
                      <RoleRoute allow={[UserRole.ORGANIZER]}>
                        <OrgTeamPage />
                      </RoleRoute>
                    }
                  />

                  <Route
                    path="/org/inbox"
                    element={
                      <RoleRoute allow={[UserRole.ORGANIZER]}>
                        <OrgInboxPage />
                      </RoleRoute>
                    }
                  />

                  <Route
                    path="/admin/*"
                    element={
                      <RoleRoute allow={[UserRole.ADMIN]}>
                        <ErrorBoundary>
                          <AdminLayout />
                        </ErrorBoundary>
                      </RoleRoute>
                    }
                  >
                    <Route index element={<AdminHomePage />} />
                    <Route path="users" element={<AdminUsersPage />} />
                    <Route path="moderation" element={<AdminModerationSection />} />
                    <Route path="moderation-settings" element={<AdminModerationSettingsPage />} />
                    <Route path="organizations" element={<Navigate to="/admin/org-verification" replace />} />
                    <Route path="org-verification" element={<AdminOrgVerificationPage />} />
                    <Route path="settings" element={<AdminSettingsPage />} />
                    <Route path="audit" element={<AdminAuditPage />} />
                    <Route path="analytics" element={<AdminAnalyticsPage />} />
                    <Route path="realtime" element={<AdminRealtimeAnalyticsPage />} />
                    <Route path="ab-test" element={<AbTestPage />} />
                    <Route path="export" element={<AdminExportPage />} />
                    {ESG_FEATURE_ENABLED && <Route path="esg" element={<AdminESGReportPage />} />}
                    <Route path="performance" element={<AdminPerformancePage />} />
                  </Route>

                  <Route
                    path="/moderator"
                    element={
                      <RoleRoute allow={[UserRole.MODERATOR]}>
                        <Navigate to="/moderation" replace />
                      </RoleRoute>
                    }
                  />

                  <Route
                    path="/moderation"
                    element={
                      <RoleRoute allow={[UserRole.ADMIN, UserRole.MODERATOR]}>
                        <ErrorBoundary>
                          <ModerationPage />
                        </ErrorBoundary>
                      </RoleRoute>
                    }
                  />
                  <Route
                    path="/moderation/stats"
                    element={
                      <RoleRoute allow={[UserRole.ADMIN, UserRole.MODERATOR]}>
                        <ModerationStatsPage />
                      </RoleRoute>
                    }
                  />
                  <Route
                    path="/moderation/my-actions"
                    element={
                      <RoleRoute allow={[UserRole.ADMIN, UserRole.MODERATOR]}>
                        <ModerationMyActionsPage />
                      </RoleRoute>
                    }
                  />
                  <Route
                    path="/my-reports"
                    element={
                      <ProtectedRoute>
                        <MyReportsPage />
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="/org/verification"
                    element={
                      <RoleRoute allow={[UserRole.ORGANIZER, UserRole.ADMIN]}>
                        <OrgVerificationPage />
                      </RoleRoute>
                    }
                  />
                  <Route
                    path="/org/stats"
                    element={
                      <RoleRoute allow={[UserRole.ORGANIZER]}>
                        <OrgStatsPage />
                      </RoleRoute>
                    }
                  />

                  <Route
                    path="/hours"
                    element={
                      <RoleRoute allow={[UserRole.VOLUNTEER]}>
                        <HoursCertificatesPage />
                      </RoleRoute>
                    }
                  />
                  <Route
                    path="/achievements"
                    element={
                      <RoleRoute allow={[UserRole.VOLUNTEER]}>
                        <AchievementsPage />
                      </RoleRoute>
                    }
                  />

                  <Route
                    path="/recommendations"
                    element={
                      <RoleRoute allow={[UserRole.VOLUNTEER, UserRole.ORGANIZER, UserRole.ADMIN, UserRole.MODERATOR]}>
                        <RecommendationsPage />
                      </RoleRoute>
                    }
                  />

                  <Route path="/settings" element={
                    <ProtectedRoute>
                        <SettingsPage />
                    </ProtectedRoute>
                  } />

                  <Route path="/me" element={
                    <ProtectedRoute>
                        <ProfileMePage />
                    </ProtectedRoute>
                  } />

                  <Route path="/create-event" element={
                    <RoleRoute allow={[UserRole.ORGANIZER]}>
                        <CreateEventPage />
                    </RoleRoute>
                  } />

                  <Route
                    path="/org/opportunities/:id/edit"
                    element={
                      <RoleRoute allow={[UserRole.ORGANIZER]}>
                        <CreateEventPage />
                      </RoleRoute>
                    }
                  />
                  
                  <Route path="/my-projects" element={<MyProjectsPage />} />

                  <Route
                    path="/my-applications"
                    element={
                      <RoleRoute allow={[UserRole.VOLUNTEER]}>
                        <MyApplicationsPage />
                      </RoleRoute>
                    }
                  />

                  <Route
                    path="/my-initiatives"
                    element={
                      <RoleRoute allow={[UserRole.ORGANIZER]}>
                        <MyInitiativesPage />
                      </RoleRoute>
                    }
                  />
                  
                  <Route path="/messages" element={
                    <RoleRoute allow={[UserRole.VOLUNTEER, UserRole.ORGANIZER]}>
                        <MessagesPage />
                    </RoleRoute>
                  } />

                  <Route
                    path="/join/:token"
                    element={
                      <JoinOrgPage />
                    }
                  />

                  {/* Public certificate verification */}
                  <Route path="/certificates/verify/:id" element={<CertificateVerifyPage />} />

                  {/* Natural language search */}
                  <Route path="/search" element={<SearchPage />} />

                  {/* Volunteer DNA */}
                  <Route
                    path="/volunteer/dna"
                    element={
                      <RoleRoute allow={[UserRole.VOLUNTEER]}>
                        <DNATestPage />
                      </RoleRoute>
                    }
                  />

                  {/* Skill Marketplace */}
                  <Route
                    path="/marketplace"
                    element={
                      <RoleRoute allow={[UserRole.VOLUNTEER, UserRole.ORGANIZER, UserRole.ADMIN]}>
                        <MarketplacePage />
                      </RoleRoute>
                    }
                  />

                  {/* Challenges */}
                  <Route
                    path="/challenges"
                    element={
                      <RoleRoute allow={[UserRole.VOLUNTEER]}>
                        <ChallengesPage />
                      </RoleRoute>
                    }
                  />

                  {/* Crisis Response */}
                  <Route path="/crisis" element={<ProtectedRoute><CrisisPage /></ProtectedRoute>} />
                  <Route path="/crisis/:id" element={<ProtectedRoute><CrisisDetailPage /></ProtectedRoute>} />
                  <Route path="/crisis/:id/mission" element={<ProtectedRoute><MissionControlPage /></ProtectedRoute>} />

                  {/* Mentorship */}
                  <Route
                    path="/mentorship"
                    element={
                      <RoleRoute allow={[UserRole.VOLUNTEER]}>
                        <MentorshipPage />
                      </RoleRoute>
                    }
                  />

                  {/* Volunteer Calendar */}
                  <Route
                    path="/volunteer/calendar"
                    element={
                      <RoleRoute allow={[UserRole.VOLUNTEER]}>
                        <CalendarPage />
                      </RoleRoute>
                    }
                  />

                  {/* Volunteer Groups */}
                  <Route
                    path="/volunteer/groups"
                    element={
                      <RoleRoute allow={[UserRole.VOLUNTEER]}>
                        <GroupsPage />
                      </RoleRoute>
                    }
                  />

                  <Route path="/403" element={<ForbiddenPage />} />
                  {/* Catch all — страница 404 */}
                  <Route path="*" element={<NotFoundPage />} />
                  </Routes>
              </AnimatePresence>
            </Suspense>
          </ErrorBoundary>

          {/* Conditionally render Footer */}
          {!shouldHideFooter && (
              <Routes>
                  <Route path="/login" element={<></>} />
                  <Route path="/signup" element={<></>} />
                  <Route path="/register" element={<></>} />
                  <Route path="*" element={<Footer />} />
              </Routes>
          )}

          {/* Global Loading Overlay */}
          {isLoading && (
              <div className="fixed inset-0 z-[60] flex items-center justify-center bg-white/50 dark:bg-gray-950/50 backdrop-blur-sm">
                  <div className="w-12 h-12 border-4 border-stone-200 dark:border-gray-700 border-t-stone-900 dark:border-t-gray-200 rounded-full animate-spin"></div>
              </div>
          )}

          <ChatAssistant />
          <KeyboardShortcutsModal open={shortcutsModalOpen} onClose={closeShortcutsModal} />
          {currentUser && <CrisisAlert />}
        </div>
      </MotionConfig>
  );
};

// Wrapper for Router context
const AppWrapper = () => (
    <HashRouter>
        <ScrollToTop />
        <App />
    </HashRouter>
);

export default DEBUG_MINIMAL_APP ? TestApp : AppWrapper;
