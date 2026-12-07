import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Laptop,
  Monitor,
  Share2,
  Smartphone,
  Terminal,
  X,
} from 'lucide-react';
import {
  ANDROID_APK_DOWNLOAD_URL,
  ANDROID_RELEASES_PAGE_URL,
  DEVICE_PLATFORMS,
  buildLinuxDesktopEntry,
  getAppOrigin,
  getDeviceDownloadUrl,
  type DevicePlatformId,
} from '../../lib/devicePlatforms';

interface DeviceDownloadsModalProps {
  open: boolean;
  onClose: () => void;
  initialPlatform?: DevicePlatformId | null;
  detectedPlatform?: DevicePlatformId | null;
  isInstallable?: boolean;
  onTriggerNativeInstall?: () => Promise<boolean>;
}

const PLATFORM_ICONS: Record<DevicePlatformId, React.ComponentType<{ className?: string }>> = {
  ios: Smartphone,
  android: Smartphone,
  windows: Monitor,
  linux: Laptop,
};

export const DeviceDownloadsModal: React.FC<DeviceDownloadsModalProps> = ({
  open,
  onClose,
  initialPlatform,
  detectedPlatform,
  isInstallable = false,
  onTriggerNativeInstall,
}) => {
  const [selectedId, setSelectedId] = useState<DevicePlatformId>(
    initialPlatform || detectedPlatform || 'ios'
  );
  const [copiedField, setCopiedField] = useState<'link' | 'cmd' | null>(null);

  useEffect(() => {
    if (open) {
      setSelectedId(initialPlatform || detectedPlatform || 'ios');
    }
  }, [open, initialPlatform, detectedPlatform]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const activePlatform =
    DEVICE_PLATFORMS.find((p) => p.id === selectedId) || DEVICE_PLATFORMS[0];
  const appOrigin = getAppOrigin();
  const directUrl = getDeviceDownloadUrl(activePlatform.id);
  const cliCommandText = activePlatform.cliCommand
    ? activePlatform.cliCommand.command(appOrigin)
    : null;
  const canWebShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const handleCopy = async (text: string, field: 'link' | 'cmd') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  const handleShareLink = async () => {
    if (!canWebShare) return;
    try {
      await navigator.share({
        title: `LedgerFlow for ${activePlatform.name}`,
        text: `Install LedgerFlow on ${activePlatform.name}`,
        url: directUrl,
      });
    } catch {
      // User dismissed share sheet
    }
  };

  const handleDownloadLinuxDesktop = () => {
    const content = buildLinuxDesktopEntry(appOrigin);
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
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="device-downloads-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
    >
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="device-downloads-modal-title"
              className="text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              Download LedgerFlow for Your Devices
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Choose a platform to get its direct install link, standalone launcher, and setup steps.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close device downloads dialog"
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-h-[40px] min-w-[40px]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Interactive platform switcher */}
        <div
          role="tablist"
          aria-label="Target device platform"
          className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800"
        >
          {DEVICE_PLATFORMS.map((platform) => {
            const Icon = PLATFORM_ICONS[platform.id];
            const isSelected = platform.id === activePlatform.id;
            return (
              <button
                key={platform.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedId(platform.id)}
                className={`inline-flex items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap min-h-[40px] ${
                  isSelected
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{platform.id === 'ios' ? 'iOS' : platform.name}</span>
              </button>
            );
          })}
        </div>

        {/* Selected Platform Panel */}
        <div role="tabpanel" className="mt-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {activePlatform.name}
                {detectedPlatform === activePlatform.id && (
                  <span className="ml-2 text-xs font-normal text-teal-700 dark:text-teal-400">
                    · This device
                  </span>
                )}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {activePlatform.targetDevices} · {activePlatform.requirements}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isInstallable && onTriggerNativeInstall && (
                <button
                  type="button"
                  onClick={() => {
                    onTriggerNativeInstall();
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-600 hover:bg-teal-700 px-4 py-2 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Install Now</span>
                </button>
              )}

              {activePlatform.id === 'android' && (
                <>
                  <a
                    href={ANDROID_APK_DOWNLOAD_URL}
                    download="LedgerFlow.apk"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg bg-teal-600 hover:bg-teal-700 px-4 py-2 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Download LedgerFlow.apk</span>
                  </a>
                  <a
                    href={ANDROID_RELEASES_PAGE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>All Releases</span>
                  </a>
                </>
              )}

              {activePlatform.id === 'linux' && (
                <button
                  type="button"
                  onClick={handleDownloadLinuxDesktop}
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-600 hover:bg-teal-700 px-4 py-2 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Download .desktop Launcher</span>
                </button>
              )}
            </div>
          </div>

          {/* Direct Device Link */}
          <div>
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Direct {activePlatform.id === 'ios' ? 'iOS' : activePlatform.name} App Link
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <a
                href={directUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-w-[200px] inline-flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono text-teal-700 dark:text-teal-400 hover:underline truncate min-h-[40px]"
              >
                <span className="truncate">{directUrl}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </a>

              <button
                type="button"
                onClick={() => handleCopy(directUrl, 'link')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
              >
                {copiedField === 'link' ? (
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

              {canWebShare && (
                <button
                  type="button"
                  onClick={handleShareLink}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
                >
                  <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Send to Device</span>
                </button>
              )}
            </div>
          </div>

          {/* Setup Steps */}
          <div>
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Installation Steps
            </p>
            <ol className="mt-2 space-y-2 text-sm text-slate-600 dark:text-slate-300 list-decimal list-inside leading-relaxed">
              {activePlatform.steps.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ol>
          </div>

          {/* Optional CLI Standalone Command (Windows / Linux) */}
          {activePlatform.cliCommand && cliCommandText && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <Terminal className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                  <span>{activePlatform.cliCommand.label}</span>
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(cliCommandText, 'cmd')}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap"
                >
                  {copiedField === 'cmd' ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copied Command</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy Command</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="mt-2 overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs font-mono text-slate-800 dark:text-slate-200">
                <code>{cliCommandText}</code>
              </pre>
            </div>
          )}
        </div>

        <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
          <a
            href="https://github.com/Naveen71201/LedgerFlow"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-400 hover:underline whitespace-nowrap"
          >
            View Source &amp; Docs on GitHub
          </a>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 px-4 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 transition-colors min-h-[40px]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
