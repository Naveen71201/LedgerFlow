import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Landmark,
  ReceiptText,
  Tags,
  Target,
  SlidersHorizontal,
  Plus,
  Moon,
  Sun,
  LogOut,
} from 'lucide-react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { auth, testFirestoreConnection } from './lib/firebase';
import { useFinanceData } from './hooks/useFinanceData';
import { useRealtimeSync } from './hooks/useRealtimeSync';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { AddTransactionModal } from './components/modals/AddTransactionModal';
import { OverviewView } from './components/views/OverviewView';
import { AccountsSyncView } from './components/views/AccountsSyncView';
import { TransactionsView } from './components/views/TransactionsView';
import { CategoriesView } from './components/views/CategoriesView';
import { GoalsAlertsView } from './components/views/GoalsAlertsView';
import { SettingsAccessibilityView } from './components/views/SettingsAccessibilityView';
import type { AppRoute } from './types/finance';

const NAV_ITEMS: Array<{ id: AppRoute; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'accounts', label: 'Accounts', icon: Landmark },
  { id: 'transactions', label: 'Ledger', icon: ReceiptText },
  { id: 'categories', label: 'Categories', icon: Tags },
  { id: 'goals', label: 'Goals & Alerts', icon: Target },
  { id: 'settings', label: 'Accessibility', icon: SlidersHorizontal },
];

function WorkspaceShell() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [activeRoute, setActiveRoute] = useState<AppRoute>('overview');
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  // Local theme & accessibility states synced with Firestore UserProfile when signed in
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });
  const [highContrast, setHighContrast] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [largeText, setLargeText] = useState(false);

  useEffect(() => {
    testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const finance = useFinanceData(user, authReady);

  // Sync persisted preferences from Firestore profile once loaded
  useEffect(() => {
    if (finance.profile) {
      setDarkMode(finance.profile.darkMode);
      setHighContrast(finance.profile.highContrast);
      setReducedMotion(finance.profile.reducedMotion);
      setLargeText(finance.profile.largeText);
    }
  }, [finance.profile]);

  // Apply root accessibility and theme classes
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', darkMode);
    root.classList.toggle('high-contrast', highContrast);
    root.classList.toggle('reduce-motion', reducedMotion);
    root.classList.toggle('large-text', largeText);
  }, [darkMode, highContrast, reducedMotion, largeText]);

  const realtime = useRealtimeSync(
    user?.uid,
    async (connection) => {
      const inst = typeof connection.institutionName === 'string' ? connection.institutionName : 'Connected Bank';
      await finance.addAccount({
        institutionName: inst,
        accountName: `${inst} Checking`,
        accountType: 'checking',
        mask: '0000',
        balance: 0,
        currency: finance.profile?.currency || 'USD',
        syncProvider: 'oauth2',
        syncStatus: 'synced',
      });
      await finance.createAlert({
        title: `OAuth2 Bank Linked: ${inst}`,
        message: `${inst} authorized via OAuth2 and connected to the real-time WebSocket feed.`,
        severity: 'success',
        ruleType: 'sync_event',
      });
      setLiveAnnouncement(`${inst} connected via OAuth2.`);
    },
    (event) => {
      if (event.type === 'sync:completed') {
        setLiveAnnouncement('Real-time account sync completed.');
      }
    }
  );

  const handleToggleDark = () => {
    const next = !darkMode;
    setDarkMode(next);
    if (user) {
      finance.updateProfilePrefs({ darkMode: next });
    }
  };

  const handleToggleHighContrast = () => {
    const next = !highContrast;
    setHighContrast(next);
    if (user) {
      finance.updateProfilePrefs({ highContrast: next });
    }
  };

  const handleToggleReducedMotion = () => {
    const next = !reducedMotion;
    setReducedMotion(next);
    if (user) {
      finance.updateProfilePrefs({ reducedMotion: next });
    }
  };

  const handleToggleLargeText = () => {
    const next = !largeText;
    setLargeText(next);
    if (user) {
      finance.updateProfilePrefs({ largeText: next });
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#090D16] text-slate-600 dark:text-slate-300 text-sm">
        Initializing LedgerFlow...
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <AuthGate darkMode={darkMode} onToggleDarkMode={handleToggleDark} />
        <OfflineIndicator />
      </>
    );
  }

  const activeNav = NAV_ITEMS.find((n) => n.id === activeRoute) || NAV_ITEMS[0];
  const currency = finance.profile?.currency || 'USD';
  const unreadAlertsCount = finance.alerts.filter((a) => !a.acknowledged).length;

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* ARIA live region for real-time sync and savings alerts */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {/* Desktop Sidebar Navigation */}
      <aside
        aria-label="Primary sidebar navigation"
        className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
      >
        <div className="h-16 px-6 flex items-center border-b border-slate-200 dark:border-slate-800">
          <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
            LedgerFlow
          </span>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveRoute(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors min-h-[42px] ${
                  isActive
                    ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 whitespace-nowrap">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'goals' && unreadAlertsCount > 0 && (
                  <span className="font-mono tabular-nums text-xs text-amber-700 dark:text-amber-400">
                    {unreadAlertsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
            <p className="font-medium text-slate-800 dark:text-slate-200 truncate">
              {finance.profile?.displayName || user.displayName || 'Account Holder'}
            </p>
            <p className="truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-h-[40px]"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-0">
        <header className="h-16 px-4 sm:px-8 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="lg:hidden font-display text-base font-bold tracking-tight whitespace-nowrap shrink-0">
              LedgerFlow
            </span>
            <span className="hidden lg:inline text-sm text-slate-500 dark:text-slate-400">
              Workspace
            </span>
            <span className="hidden lg:inline text-slate-300 dark:text-slate-700" aria-hidden="true">
              /
            </span>
            <h1 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
              {activeNav.label}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={handleToggleDark}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-h-[40px] min-w-[40px]"
            >
              {darkMode ? <Sun className="w-4 h-4" aria-hidden="true" /> : <Moon className="w-4 h-4" aria-hidden="true" />}
            </button>
            <button
              type="button"
              onClick={() => setTxModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 px-3.5 py-2 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Entry</span>
            </button>
          </div>
        </header>

        <main id="main-content" className="flex-1 p-4 sm:p-8 max-w-[1400px] w-full mx-auto">
          {finance.dataError && (
            <div
              role="alert"
              className="mb-6 rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/60 px-4 py-3 text-sm text-red-800 dark:text-red-200"
            >
              {finance.dataError}
            </div>
          )}

          {activeRoute === 'overview' && (
            <OverviewView
              currency={currency}
              accounts={finance.accounts}
              categories={finance.categories}
              transactions={finance.transactions}
              goals={finance.goals}
              alerts={finance.alerts}
              analytics={finance.analytics}
              loading={finance.loading}
              onNavigate={setActiveRoute}
              onOpenAddTransaction={() => setTxModalOpen(true)}
              onAcknowledgeAlert={finance.acknowledgeAlert}
              onLoadStarterPortfolio={finance.loadStarterPortfolio}
              onSyncAll={() => realtime.triggerSync()}
              syncing={realtime.syncing}
            />
          )}

          {activeRoute === 'accounts' && (
            <AccountsSyncView
              uid={user.uid}
              currency={currency}
              accounts={finance.accounts}
              categories={finance.categories}
              wsConnected={realtime.wsConnected}
              syncing={realtime.syncing}
              lastSyncAt={realtime.lastSyncAt}
              onTriggerSync={realtime.triggerSync}
              onAddAccount={finance.addAccount}
              onRemoveAccount={finance.removeAccount}
              onImportTransactions={finance.importParsedTransactions}
            />
          )}

          {activeRoute === 'transactions' && (
            <TransactionsView
              currency={currency}
              transactions={finance.transactions}
              accounts={finance.accounts}
              categories={finance.categories}
              onOpenAddTransaction={() => setTxModalOpen(true)}
              onRecategorize={finance.recategorizeTransaction}
              onRemoveTransaction={finance.removeTransaction}
            />
          )}

          {activeRoute === 'categories' && (
            <CategoriesView
              currency={currency}
              categories={finance.categories}
              spendMap={finance.analytics.categorySpendMap}
              onAddCategory={finance.addCategory}
              onUpdateCategory={finance.updateCategory}
              onRemoveCategory={finance.removeCategory}
            />
          )}

          {activeRoute === 'goals' && (
            <GoalsAlertsView
              currency={currency}
              goals={finance.goals}
              alerts={finance.alerts}
              alertRules={finance.alertRules}
              categories={finance.categories}
              onAddGoal={finance.addGoal}
              onContributeGoal={finance.contributeToGoal}
              onRemoveGoal={finance.removeGoal}
              onAddAlertRule={finance.addAlertRule}
              onToggleAlertRule={finance.toggleAlertRule}
              onRemoveAlertRule={finance.removeAlertRule}
              onAcknowledgeAlert={finance.acknowledgeAlert}
              onRunSweep={finance.runAutomatedAlertSweep}
            />
          )}

          {activeRoute === 'settings' && (
            <SettingsAccessibilityView
              profile={finance.profile}
              darkMode={darkMode}
              highContrast={highContrast}
              reducedMotion={reducedMotion}
              largeText={largeText}
              onToggleDarkMode={handleToggleDark}
              onToggleHighContrast={handleToggleHighContrast}
              onToggleReducedMotion={handleToggleReducedMotion}
              onToggleLargeText={handleToggleLargeText}
              onUpdateProfile={finance.updateProfilePrefs}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation (<= 15% viewport height, >= 44px touch targets) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-16 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-6"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveRoute(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium min-h-[44px] ${
                isActive
                  ? 'text-teal-700 dark:text-teal-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-[56px]">{item.label.split(' ')[0]}</span>
            </button>
          );
        })}
      </nav>

      <AddTransactionModal
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        accounts={finance.accounts}
        categories={finance.categories}
        onSubmit={finance.addTransaction}
      />

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceShell />
    </ErrorBoundary>
  );
}
