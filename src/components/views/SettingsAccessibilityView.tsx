import React, { useState } from 'react';
import { Monitor, Smartphone, Eye, Moon, Sun, Check } from 'lucide-react';
import { PWAInstallButton } from '../PWAInstallButton';
import { VALID_CURRENCIES, type CurrencyCode, type UserProfile } from '../../types/finance';

interface SettingsAccessibilityViewProps {
  profile: UserProfile | null;
  darkMode: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  largeText: boolean;
  onToggleDarkMode: () => void;
  onToggleHighContrast: () => void;
  onToggleReducedMotion: () => void;
  onToggleLargeText: () => void;
  onUpdateProfile: (
    updates: Partial<
      Pick<UserProfile, 'displayName' | 'currency' | 'monthlyIncome' | 'autoSavingsTargetPct'>
    >
  ) => Promise<void>;
}

export const SettingsAccessibilityView: React.FC<SettingsAccessibilityViewProps> = ({
  profile,
  darkMode,
  highContrast,
  reducedMotion,
  largeText,
  onToggleDarkMode,
  onToggleHighContrast,
  onToggleReducedMotion,
  onToggleLargeText,
  onUpdateProfile,
}) => {
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [currency, setCurrency] = useState<CurrencyCode>(profile?.currency || 'USD');
  const [monthlyIncome, setMonthlyIncome] = useState(String(profile?.monthlyIncome ?? 6500));
  const [savingsPct, setSavingsPct] = useState(String(profile?.autoSavingsTargetPct ?? 20));
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdateProfile({
      displayName: displayName.trim() || profile?.displayName || 'Account Holder',
      currency,
      monthlyIncome: Math.max(0, Number(monthlyIncome) || 0),
      autoSavingsTargetPct: Math.min(100, Math.max(0, Number(savingsPct) || 0)),
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Theme & Accessibility */}
      <section
        data-surface="card"
        aria-labelledby="a11y-settings-heading"
        className="xl:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5"
      >
        <div className="flex items-center gap-2">
          <Eye className="w-4 h-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
          <h2 id="a11y-settings-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Appearance &amp; Accessibility (WCAG AA)
          </h2>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          <div className="py-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Dark Mode</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Low-glare slate surface palette with optical contrast compensation
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={darkMode}
              onClick={onToggleDarkMode}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors min-h-[40px] ${
                darkMode
                  ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              {darkMode ? <Moon className="w-3.5 h-3.5" aria-hidden="true" /> : <Sun className="w-3.5 h-3.5" aria-hidden="true" />}
              <span>{darkMode ? 'Dark On' : 'Light On'}</span>
            </button>
          </div>

          <div className="py-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">High Contrast Surfaces</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Increases container border weight and foreground-to-canvas luminance contrast
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={highContrast}
              onClick={onToggleHighContrast}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors min-h-[40px] ${
                highContrast
                  ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              {highContrast ? 'Enabled' : 'Standard'}
            </button>
          </div>

          <div className="py-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Reduced Motion</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Disables animations and transitions across charts, modals, and navigation
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={reducedMotion}
              onClick={onToggleReducedMotion}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors min-h-[40px] ${
                reducedMotion
                  ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              {reducedMotion ? 'Reduced' : 'Default'}
            </button>
          </div>

          <div className="py-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Larger Base Typography</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Scales interface text and tabular numerals by 112.5% for easier reading
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={largeText}
              onClick={onToggleLargeText}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors min-h-[40px] ${
                largeText
                  ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              {largeText ? 'Large (112.5%)' : 'Standard (100%)'}
            </button>
          </div>
        </div>
      </section>

      {/* Profile Preferences & Cross-Platform PWA */}
      <div className="xl:col-span-6 space-y-6">
        <section
          data-surface="card"
          aria-labelledby="profile-settings-heading"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6"
        >
          <h2 id="profile-settings-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Financial Profile &amp; Baseline Targets
          </h2>
          <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pref-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Display Name
                </label>
                <input
                  id="pref-name"
                  type="text"
                  maxLength={120}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="pref-currency" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Primary Currency
                </label>
                <select
                  id="pref-currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                >
                  {VALID_CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pref-income" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Baseline Monthly Income
                </label>
                <input
                  id="pref-income"
                  type="number"
                  min="0"
                  value={monthlyIncome}
                  onChange={(e) => setMonthlyIncome(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="pref-savings-pct" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Target Savings Rate (%)
                </label>
                <input
                  id="pref-savings-pct"
                  type="number"
                  min="0"
                  max="100"
                  value={savingsPct}
                  onChange={(e) => setSavingsPct(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              {savedNotice ? (
                <span role="status" className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Preferences saved</span>
                </span>
              ) : (
                <span />
              )}
              <button
                type="submit"
                className="rounded-lg bg-teal-600 hover:bg-teal-700 px-5 py-2 text-sm font-medium text-white transition-colors min-h-[40px]"
              >
                Save Preferences
              </button>
            </div>
          </form>
        </section>

        <section
          data-surface="card"
          aria-labelledby="cross-platform-heading"
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6"
        >
          <div className="flex items-center justify-between gap-4">
            <h2 id="cross-platform-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Cross-Platform App Installation
            </h2>
            <PWAInstallButton />
          </div>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            LedgerFlow runs as an installable Progressive Web App with offline caching across mobile and desktop platforms:
          </p>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex items-start gap-2.5">
              <Smartphone className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">iOS &amp; Android</p>
                <p className="mt-0.5">Safari Share → Add to Home Screen, or Chrome Install App prompt.</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Monitor className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">Windows &amp; Linux</p>
                <p className="mt-0.5">Install from Chrome, Edge, or Brave address bar as a standalone window.</p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
