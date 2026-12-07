import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Laptop,
  Monitor,
  Smartphone,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  ANDROID_APK_DOWNLOAD_URL,
  DEVICE_PLATFORMS,
  buildLinuxDesktopEntry,
  getAppOrigin,
  getDeviceDownloadUrl,
  type DevicePlatformId,
} from '../lib/devicePlatforms';
import { DeviceDownloadsModal } from './modals/DeviceDownloadsModal';

const PLATFORM_ICONS: Record<DevicePlatformId, React.ComponentType<{ className?: string }>> = {
  ios: Smartphone,
  android: Smartphone,
  windows: Monitor,
  linux: Laptop,
};

export const DeviceDownloadsSection: React.FC = () => {
  const { isInstallable, isInstalled, detectedPlatform, install } = usePWAInstall();
  const [modalPlatform, setModalPlatform] = useState<DevicePlatformId | null>(null);
  const [copiedId, setCopiedId] = useState<DevicePlatformId | null>(null);

  const handleCopyUrl = async (platformId: DevicePlatformId) => {
    try {
      await navigator.clipboard.writeText(getDeviceDownloadUrl(platformId));
      setCopiedId(platformId);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDownloadLinuxDesktop = () => {
    const content = buildLinuxDesktopEntry(getAppOrigin());
    const blob = new Blob([content], { type: 'application/x-desktop;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ledgerflow.desktop';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      data-surface="card"
      aria-labelledby="cross-platform-heading"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="cross-platform-heading" className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Download Links by Device
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Install LedgerFlow as a standalone offline-ready app on iOS, Android, Windows, and Linux.
          </p>
        </div>

        {!isInstalled && isInstallable && (
          <button
            type="button"
            onClick={install}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-600 hover:bg-teal-700 px-4 py-2 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Install on This Device</span>
          </button>
        )}
      </div>

      <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
        {DEVICE_PLATFORMS.map((platform) => {
          const Icon = PLATFORM_ICONS[platform.id];
          const url = getDeviceDownloadUrl(platform.id);
          const isCurrent = detectedPlatform === platform.id;

          return (
            <div
              key={platform.id}
              className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0">
                <Icon className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {platform.name}
                    {isCurrent && (
                      <span className="ml-2 text-xs font-normal text-teal-700 dark:text-teal-400">
                        · Current device
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {platform.targetDevices} · {platform.requirements}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href={url}
                  onClick={(e) => {
                    e.preventDefault();
                    setModalPlatform(platform.id);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-teal-700 dark:text-teal-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap min-h-[40px]"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{platform.actionLabel}</span>
                </a>

                {platform.id === 'android' && (
                  <a
                    href={ANDROID_APK_DOWNLOAD_URL}
                    download="LedgerFlow.apk"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 px-3 py-2 text-xs font-medium text-white transition-colors whitespace-nowrap min-h-[40px]"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Download APK</span>
                  </a>
                )}

                {platform.id === 'linux' && (
                  <button
                    type="button"
                    onClick={handleDownloadLinuxDesktop}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap min-h-[40px]"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>.desktop</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleCopyUrl(platform.id)}
                  aria-label={`Copy direct download link for ${platform.name}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap min-h-[40px]"
                >
                  {copiedId === platform.id ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy Link</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <DeviceDownloadsModal
        open={modalPlatform !== null}
        onClose={() => setModalPlatform(null)}
        initialPlatform={modalPlatform}
        detectedPlatform={detectedPlatform}
        isInstallable={isInstallable}
        onTriggerNativeInstall={install}
      />
    </section>
  );
};
