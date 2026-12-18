import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { Navbar } from './components/Navbar';
import { SnowfallDecor } from './components/SnowfallDecor';
import { useAuth } from './context/AuthContext';
import { AdminAssignmentsPage } from './pages/AdminAssignmentsPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AdminParticipantsPage } from './pages/AdminParticipantsPage';
import { AdminSettingsPage } from './pages/AdminSettingsPage';
import { LoginPage } from './pages/LoginPage';
import { ParticipantDashboardPage } from './pages/ParticipantDashboardPage';
import { RecipientRevealPage } from './pages/RecipientRevealPage';
import { RegisterPage } from './pages/RegisterPage';
import { SpinWheelPage } from './pages/SpinWheelPage';
import { WelcomePage } from './pages/WelcomePage';
import {
  initializeDefaultEvent,
  subscribeAdminParticipants,
  subscribeEvent,
  subscribeMyAssignment,
  subscribeMyParticipant,
  subscribeRoster,
} from './services/exchangeService';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  DEFAULT_EVENT_ID,
  GIFT_BUDGET_PHP,
  type AppPage,
  type AssignmentRecord,
  type ExchangeEvent,
  type ParticipantRecord,
  type PublicRosterEntry,
} from './types/exchange';

const ROUTE_TO_PAGE: Record<string, AppPage> = {
  '/': 'welcome',
  '/register': 'register',
  '/login': 'login',
  '/dashboard': 'dashboard',
  '/spin': 'spin',
  '/reveal': 'reveal',
  '/admin': 'admin',
  '/admin/participants': 'admin-participants',
  '/admin/settings': 'admin-settings',
  '/admin/assignments': 'admin-assignments',
};

const PAGE_TO_ROUTE: Record<AppPage, string> = {
  welcome: '/',
  register: '/register',
  login: '/login',
  dashboard: '/dashboard',
  spin: '/spin',
  reveal: '/reveal',
  admin: '/admin',
  'admin-participants': '/admin/participants',
  'admin-settings': '/admin/settings',
  'admin-assignments': '/admin/assignments',
};

function getInitialPage(): AppPage {
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
  return ROUTE_TO_PAGE[pathname] || 'welcome';
}

export default function App() {
  const {
    firebaseUser,
    authReady,
    userProfile,
    participant: authParticipant,
    isAdmin,
    needsGoogleEnrollment,
    logout,
  } = useAuth();

  const [currentPage, setCurrentPage] = useState<AppPage>(getInitialPage);
  const [event, setEvent] = useState<ExchangeEvent | null>(null);
  const [eventLoading, setEventLoading] = useState(true);
  const [roster, setRoster] = useState<PublicRosterEntry[]>([]);
  const [liveParticipant, setLiveParticipant] = useState<ParticipantRecord | null>(null);
  const [myAssignment, setMyAssignment] = useState<AssignmentRecord | null>(null);
  const [adminParticipants, setAdminParticipants] = useState<ParticipantRecord[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  const navigate = useCallback((page: AppPage) => {
    setCurrentPage(page);
    const targetPath = PAGE_TO_ROUTE[page] || '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPage(getInitialPage());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const showSuccessToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Public event metadata subscription (contains zero PII)
  useEffect(() => {
    const unsub = subscribeEvent(
      DEFAULT_EVENT_ID,
      (ev) => {
        setEvent(ev);
        setEventLoading(false);
      },
      () => {
        setEventLoading(false);
      }
    );
    return unsub;
  }, []);

  // Auto-initialize default event once when admin signs in and no event exists yet
  useEffect(() => {
    if (authReady && firebaseUser && isAdmin && !eventLoading && event === null) {
      void initializeDefaultEvent(firebaseUser.uid);
    }
  }, [authReady, firebaseUser, isAdmin, eventLoading, event]);

  // Authenticated participant & roster subscriptions
  const uid = firebaseUser?.uid || null;
  useEffect(() => {
    if (!authReady || !uid) {
      setRoster([]);
      setLiveParticipant(null);
      setMyAssignment(null);
      return;
    }

    const unsubRoster = subscribeRoster(DEFAULT_EVENT_ID, setRoster);
    const unsubParticipant = subscribeMyParticipant(DEFAULT_EVENT_ID, uid, setLiveParticipant);
    const unsubAssignment = subscribeMyAssignment(DEFAULT_EVENT_ID, uid, setMyAssignment);

    return () => {
      unsubRoster();
      unsubParticipant();
      unsubAssignment();
    };
  }, [authReady, uid]);

  // Admin-only full participant list subscription
  useEffect(() => {
    if (!authReady || !uid || !isAdmin) {
      setAdminParticipants([]);
      return;
    }
    return subscribeAdminParticipants(DEFAULT_EVENT_ID, setAdminParticipants);
  }, [authReady, uid, isAdmin]);

  // Route guard enforcement
  useEffect(() => {
    if (!authReady) return;

    const adminPages: AppPage[] = [
      'admin',
      'admin-participants',
      'admin-settings',
      'admin-assignments',
    ];
    const protectedPages: AppPage[] = ['dashboard', 'spin', 'reveal', ...adminPages];

    if (!firebaseUser && protectedPages.includes(currentPage)) {
      navigate('login');
      return;
    }

    if (firebaseUser && !isAdmin && adminPages.includes(currentPage)) {
      navigate('dashboard');
      return;
    }

    const isUnverifiedOrganizer =
      firebaseUser?.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL &&
      !firebaseUser.emailVerified;

    if (firebaseUser && currentPage === 'login') {
      if (isUnverifiedOrganizer) {
        navigate('dashboard');
      } else if (needsGoogleEnrollment) {
        navigate('register');
      }
    }
  }, [authReady, firebaseUser, isAdmin, needsGoogleEnrollment, currentPage, navigate]);

  const handleLogout = async () => {
    await logout();
    navigate('welcome');
    showSuccessToast('You have been logged out.');
  };

  const activeParticipant = liveParticipant || authParticipant;
  const hasRevealedRecipient =
    myAssignment?.spinStatus === 'completed' && Boolean(myAssignment.recipientName);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center">
        <div className="text-sm text-[#57534E]">Loading Christmas Exchange...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#1C1917] relative pb-16 md:pb-0">
      <SnowfallDecor />

      <Navbar
        currentPage={currentPage}
        onNavigate={navigate}
        isSignedIn={Boolean(firebaseUser)}
        isAdmin={isAdmin}
        hasParticipant={Boolean(activeParticipant)}
        hasRevealedRecipient={hasRevealedRecipient}
        onLogout={handleLogout}
      />

      {toast && (
        <div
          role="status"
          className="fixed top-20 right-4 z-40 max-w-sm bg-[#1B4332] text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2.5 text-sm"
        >
          <CheckCircle2 className="w-4 h-4 text-[#C9A227] shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      <main className="flex-1 relative z-10">
        {currentPage === 'welcome' && (
          <WelcomePage
            event={event}
            eventLoading={eventLoading}
            isSignedIn={Boolean(firebaseUser)}
            isAdmin={isAdmin}
            onNavigate={navigate}
          />
        )}

        {currentPage === 'register' && (
          <RegisterPage
            event={event}
            onNavigate={navigate}
            onSuccessToast={showSuccessToast}
          />
        )}

        {currentPage === 'login' && (
          <LoginPage onNavigate={navigate} onSuccessToast={showSuccessToast} />
        )}

        {currentPage === 'dashboard' && (
          <ParticipantDashboardPage
            userProfile={userProfile}
            participant={activeParticipant}
            event={event}
            assignment={myAssignment}
            onNavigate={navigate}
            onSuccessToast={showSuccessToast}
          />
        )}

        {currentPage === 'spin' && (
          <SpinWheelPage
            event={event}
            roster={roster}
            participant={activeParticipant}
            assignment={myAssignment}
            isAdmin={isAdmin}
            onNavigate={navigate}
            onSuccessToast={showSuccessToast}
          />
        )}

        {currentPage === 'reveal' && (
          <RecipientRevealPage assignment={myAssignment} onNavigate={navigate} />
        )}

        {currentPage === 'admin' && firebaseUser && isAdmin && (
          <AdminDashboardPage
            adminUid={firebaseUser.uid}
            event={event}
            participants={adminParticipants}
            hasParticipant={Boolean(activeParticipant)}
            onNavigate={navigate}
            onSuccessToast={showSuccessToast}
          />
        )}

        {currentPage === 'admin-participants' && isAdmin && (
          <AdminParticipantsPage
            event={event}
            participants={adminParticipants}
            onNavigate={navigate}
            onSuccessToast={showSuccessToast}
          />
        )}

        {currentPage === 'admin-settings' && isAdmin && (
          <AdminSettingsPage
            event={event}
            participants={adminParticipants}
            currentAdminUid={firebaseUser?.uid || ''}
            onNavigate={navigate}
            onSuccessToast={showSuccessToast}
          />
        )}

        {currentPage === 'admin-assignments' && isAdmin && (
          <AdminAssignmentsPage event={event} onNavigate={navigate} />
        )}
      </main>

      <footer className="relative z-10 border-t border-[#E6DFD5] bg-[#FAF8F5] py-6 px-4 sm:px-6 text-center text-xs text-[#57534E]">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>Kris Kringle Wheel · Christmas Exchange Gift</span>
          <span>Christmas Gift Budget: Maximum of ₱{GIFT_BUDGET_PHP} per person.</span>
        </div>
      </footer>
    </div>
  );
}
