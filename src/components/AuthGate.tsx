import React, { useState } from 'react';
import { ShieldCheck, ArrowRight, Moon, Sun, Download } from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  DEVICE_PLATFORMS,
  getDeviceDownloadUrl,
  type DevicePlatformId,
} from '../lib/devicePlatforms';
import { PWAInstallButton } from './PWAInstallButton';
import { DeviceDownloadsModal } from './modals/DeviceDownloadsModal';

interface AuthGateProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({ darkMode, onToggleDarkMode }) => {
  const [signingIn, setSigningIn] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const [downloadPlatform, setDownloadPlatform] = useState<DevicePlatformId | null>(null);
  const { isInstallable, detectedPlatform, install } = usePWAInstall();

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setErrorMsg(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to complete sign-in.';
      setErrorMsg(msg);
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#090D16] text-slate-900 dark:text-slate-100">
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-8">
        <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
          LedgerFlow
        </span>
        <div className="flex items-center gap-3 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-h-[40px] min-w-[40px]"
          >
            {darkMode ? <Sun className="w-4 h-4" aria-hidden="true" /> : <Moon className="w-4 h-4" aria-hidden="true" />}
          </button>
        </div>
      </header>

      <main id="main-content" className="flex-1 flex items-center justify-center px-6 py-10">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <section className="lg:col-span-6 flex flex-col justify-between bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8">
            <div>
              <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
                Personal Finance &amp; Cashflow Analytics
              </p>
              <h1 className="mt-3 font-display text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 [text-wrap:balance]">
                Clarity over every account, budget, and savings milestone.
              </h1>
              <p className="mt-4 text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                Connect accounts via OAuth2, track cashflow in real time across iOS, Android,
                Windows, and Linux, and automate alerts before budgets drift.
              </p>

              <dl className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-slate-200 dark:border-slate-800 pt-6">
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Sync Transport</dt>
                  <dd className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                    OAuth2 &amp; WebSocket
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Isolation</dt>
                  <dd className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                    Per-User Ledger
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 dark:text-slate-400">Accessibility</dt>
                  <dd className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                    WCAG AA &amp; Keyboard
                  </dd>
                </div>
              </dl>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800">
              {errorMsg && (
                <div
                  role="alert"
                  className="mb-4 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/60 px-4 py-3 text-sm text-red-800 dark:text-red-200"
                >
                  {errorMsg}
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={signingIn}
                className="w-full inline-flex items-center justify-center gap-3 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 px-6 py-3 text-sm font-semibold text-white transition-colors min-h-[44px]"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{signingIn ? 'Opening Secure Sign-In...' : 'Sign In with Google'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>

              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                Your financial records are encrypted in transit and accessible only to your verified account.
              </p>

              <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
                  <Download className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                  <span>Download app:</span>
                </span>
                {DEVICE_PLATFORMS.map((platform, idx) => (
                  <React.Fragment key={platform.id}>
                    {idx > 0 && (
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                        ·
                      </span>
                    )}
                    <a
                      href={getDeviceDownloadUrl(platform.id)}
                      onClick={(e) => {
                        e.preventDefault();
                        setDownloadPlatform(platform.id);
                      }}
                      className="font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap py-1"
                    >
                      {platform.id === 'ios' ? 'iOS' : platform.name}
                    </a>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </section>

          <DeviceDownloadsModal
            open={downloadPlatform !== null}
            onClose={() => setDownloadPlatform(null)}
            initialPlatform={downloadPlatform}
            detectedPlatform={detectedPlatform}
            isInstallable={isInstallable}
            onTriggerNativeInstall={install}
          />

          <div className="lg:col-span-6 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900 min-h-[300px] relative">
            {!imgFailed ? (
              <img
                src="/src/assets/images/auth_vault_visual_1796569976286.jpg"
                alt="Minimalist architectural slate and glass atrium representing private financial security"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col justify-end p-8 bg-gradient-to-br from-slate-900 via-slate-800 to-teal-950">
                <p className="font-display text-xl font-semibold text-white">LedgerFlow Vault</p>
                <p className="mt-1 text-sm text-slate-300">Real-time personal finance analytics</p>
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 via-slate-950/40 to-transparent p-6">
              <p className="text-sm font-medium text-white">
                Cross-platform financial clarity
              </p>
              <p className="mt-1 text-xs text-slate-200">
                Installable on iOS, Android, Windows, and Linux · Real-time budget alerts
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
