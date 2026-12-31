import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { BottomDock } from './components/BottomDock';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GlassToast } from './components/GlassToast';
import { OfflineIndicator } from './components/OfflineIndicator';
import { VaultoProvider, useVaulto } from './context/VaultoContext';
import { AppRoute, Expense, SpaceType } from './types/models';
import { countActionableReminders } from './utils/reminderStatus';

const AddExpenseScreen = lazy(() =>
  import('./screens/AddExpenseScreen').then((m) => ({ default: m.AddExpenseScreen }))
);
const AnalyticsScreen = lazy(() =>
  import('./screens/AnalyticsScreen').then((m) => ({ default: m.AnalyticsScreen }))
);
const FamilyScreen = lazy(() =>
  import('./screens/FamilyScreen').then((m) => ({ default: m.FamilyScreen }))
);
const FamilySetupScreen = lazy(() =>
  import('./screens/FamilySetupScreen').then((m) => ({ default: m.FamilySetupScreen }))
);
const HomeScreen = lazy(() =>
  import('./screens/HomeScreen').then((m) => ({ default: m.HomeScreen }))
);
const LoginScreen = lazy(() =>
  import('./screens/LoginScreen').then((m) => ({ default: m.LoginScreen }))
);
const PlannerScreen = lazy(() =>
  import('./screens/PlannerScreen').then((m) => ({ default: m.PlannerScreen }))
);
const ProfileSetupScreen = lazy(() =>
  import('./screens/ProfileSetupScreen').then((m) => ({ default: m.ProfileSetupScreen }))
);
const SettingsScreen = lazy(() =>
  import('./screens/SettingsScreen').then((m) => ({ default: m.SettingsScreen }))
);
const ToolsScreen = lazy(() =>
  import('./screens/ToolsScreen').then((m) => ({ default: m.ToolsScreen }))
);

const ROUTE_TO_HASH: Record<AppRoute, string> = {
  login: '#/login',
  profile_setup: '#/profile-setup',
  family_setup: '#/family-setup',
  home: '#/home',
  family: '#/family',
  planner: '#/planner',
  add_expense: '#/add',
  analytics: '#/analytics',
  tools: '#/tools',
  settings: '#/settings',
};

const HASH_TO_ROUTE = new Map<string, AppRoute>(
  Object.entries(ROUTE_TO_HASH).map(([r, h]) => [h, r as AppRoute])
);

const AUTH_SCOPED_APP_ROUTES: ReadonlySet<AppRoute> = new Set([
  'home',
  'family',
  'planner',
  'add_expense',
  'analytics',
  'tools',
  'settings',
]);

function readInitialHashRoute(): AppRoute | null {
  if (typeof window === 'undefined') return null;
  return HASH_TO_ROUTE.get(window.location.hash) ?? null;
}

const ScreenFallback: React.FC = () => (
  <div className="flex min-h-[60vh] items-center justify-center">
    <div className="glass-panel flex items-center gap-2.5 rounded-2xl px-5 py-3">
      <Loader2 className="h-4 w-4 animate-spin text-saffron" />
      <span className="text-xs font-semibold text-text-secondary">Loading...</span>
    </div>
  </div>
);

const VaultoRouter: React.FC = () => {
  const {
    firebaseUser,
    profile,
    family,
    reminders,
    authLoading,
    familyLoading,
    familySkipped,
    toast,
    dismissToast,
    signInWithGoogle,
    skipFamily,
    setSpace,
  } = useVaulto();

  const [route, setRoute] = useState<AppRoute>('login');
  const [expenseReturnRoute, setExpenseReturnRoute] = useState<AppRoute>('home');
  const [settingsReturnRoute, setSettingsReturnRoute] = useState<AppRoute>('home');
  const [draftExpense, setDraftExpense] = useState<{
    amount: string;
    note: string;
  }>({ amount: '', note: '' });
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  const dueCount = useMemo(
    () => countActionableReminders(reminders),
    [reminders]
  );

  // Sync authoritative auth/onboarding state -> route (respecting valid deep-link hashes)
  useEffect(() => {
    if (authLoading || familyLoading) return;
    if (!firebaseUser || !profile) {
      setRoute('login');
      return;
    }
    if (!profile.profileCompleted) {
      setRoute('profile_setup');
      return;
    }
    if (family || familySkipped || profile.familyId) {
      setRoute((prev) => {
        if (prev === 'login' || prev === 'profile_setup' || prev === 'family_setup') {
          const hashTarget = readInitialHashRoute();
          return hashTarget && AUTH_SCOPED_APP_ROUTES.has(hashTarget) ? hashTarget : 'home';
        }
        return prev;
      });
      return;
    }
    setRoute((prev) =>
      prev === 'login' || prev === 'profile_setup' ? 'family_setup' : prev
    );
  }, [authLoading, familyLoading, firebaseUser, profile, family, familySkipped]);

  // Push route changes into location hash for Back/Forward navigation
  useEffect(() => {
    if (authLoading || familyLoading || typeof window === 'undefined') return;
    const desired = ROUTE_TO_HASH[route];
    if (window.location.hash !== desired) {
      window.history.replaceState(null, '', desired);
    }
  }, [route, authLoading, familyLoading]);

  // Listen to browser Back/Forward hash changes safely within authorized routes
  useEffect(() => {
    const onHashChange = () => {
      if (!firebaseUser || !profile?.profileCompleted) return;
      const target = readInitialHashRoute();
      if (target && AUTH_SCOPED_APP_ROUTES.has(target)) {
        setRoute(target);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [firebaseUser, profile?.profileCompleted]);

  const navigate = useCallback(
    (target: AppRoute) => {
      if (target === 'add_expense') {
        setDraftExpense({ amount: '', note: '' });
        setEditingExpense(null);
        setExpenseReturnRoute(
          route === 'family' || route === 'tools' || route === 'planner' || route === 'analytics'
            ? route
            : 'home'
        );
      } else if (target === 'settings' && route !== 'settings' && route !== 'add_expense') {
        setSettingsReturnRoute(route);
      }
      if (typeof window !== 'undefined' && window.location.hash !== ROUTE_TO_HASH[target]) {
        window.history.pushState(null, '', ROUTE_TO_HASH[target]);
      }
      setRoute(target);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [route]
  );

  if (authLoading || (firebaseUser && familyLoading)) {
    return (
      <div className="bg-glass-mesh flex min-h-screen items-center justify-center">
        <div className="glass-panel flex flex-col items-center gap-3 rounded-3xl px-8 py-6">
          <Loader2 className="h-7 w-7 animate-spin text-saffron" />
          <p className="text-xs font-semibold text-text-secondary">
            Opening Vaulto...
          </p>
        </div>
      </div>
    );
  }

  const showDock =
    route === 'home' ||
    route === 'family' ||
    route === 'planner' ||
    route === 'tools' ||
    route === 'analytics';

  const renderScreen = () => {
    switch (route) {
      case 'login':
        return <LoginScreen onSignIn={signInWithGoogle} />;

      case 'profile_setup':
        return (
          <ProfileSetupScreen
            onComplete={() =>
              navigate(family || familySkipped || profile?.familyId ? 'home' : 'family_setup')
            }
          />
        );

      case 'family_setup':
        return (
          <FamilySetupScreen
            onSkip={() => {
              skipFamily();
              navigate('home');
            }}
            onComplete={() => navigate('home')}
          />
        );

      case 'home':
        return (
          <HomeScreen
            onAddExpense={() => navigate('add_expense')}
            onEditExpense={(expense) => {
              setDraftExpense({ amount: '', note: '' });
              setEditingExpense(expense);
              setExpenseReturnRoute('home');
              setRoute('add_expense');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onAnalytics={() => navigate('analytics')}
            onSettings={() => navigate('settings')}
            onTools={() => navigate('tools')}
            onPlanner={() => navigate('planner')}
            onFamily={() => navigate('family')}
          />
        );

      case 'family':
        return (
          <FamilyScreen
            onAddFamilyExpense={() => {
              setSpace(SpaceType.FAMILY);
              setDraftExpense({ amount: '', note: '' });
              setEditingExpense(null);
              setExpenseReturnRoute('family');
              setRoute('add_expense');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onEditExpense={(expense) => {
              setSpace(SpaceType.FAMILY);
              setDraftExpense({ amount: '', note: '' });
              setEditingExpense(expense);
              setExpenseReturnRoute('family');
              setRoute('add_expense');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenFamilySetup={() => navigate('family_setup')}
            onSettings={() => navigate('settings')}
          />
        );

      case 'planner':
        return <PlannerScreen />;

      case 'add_expense':
        return (
          <AddExpenseScreen
            initialAmount={draftExpense.amount}
            initialNote={draftExpense.note}
            editingExpense={editingExpense}
            onBack={() => {
              setDraftExpense({ amount: '', note: '' });
              setEditingExpense(null);
              navigate(expenseReturnRoute);
            }}
          />
        );

      case 'analytics':
        return <AnalyticsScreen onBack={() => navigate('home')} />;

      case 'tools':
        return (
          <ToolsScreen
            onLogSplitShare={(amount, note) => {
              setEditingExpense(null);
              setDraftExpense({ amount, note });
              setExpenseReturnRoute('tools');
              setRoute('add_expense');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        );

      case 'settings':
        return (
          <SettingsScreen
            onBack={() => navigate(settingsReturnRoute)}
            onOpenFamilySetup={() => navigate('family_setup')}
          />
        );
    }
  };

  return (
    <div className="bg-glass-mesh relative min-h-screen overflow-x-clip">
      <OfflineIndicator />

      {/* Lightweight GPU-friendly ambient radial glows behind glass surfaces */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-24 -left-24 h-96 w-96 rounded-full bg-[radial-gradient(circle,rgba(255,107,0,0.14)_0%,transparent_68%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-1/3 -right-28 h-[28rem] w-[28rem] rounded-full bg-[radial-gradient(circle,rgba(58,134,255,0.12)_0%,transparent_68%)]"
      />

      <div key={route} className="relative z-10">
        <Suspense fallback={<ScreenFallback />}>{renderScreen()}</Suspense>
      </div>

      {showDock && (
        <BottomDock
          activeRoute={route}
          onNavigate={navigate}
          dueCount={dueCount}
        />
      )}

      <GlassToast toast={toast} onDismiss={dismissToast} />
    </div>
  );
};

export function App() {
  return (
    <ErrorBoundary>
      <VaultoProvider>
        <VaultoRouter />
      </VaultoProvider>
    </ErrorBoundary>
  );
}

export default App;
