import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { DeviceDownloadsModal } from './modals/DeviceDownloadsModal';
import type { DevicePlatformId } from '../lib/devicePlatforms';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const {
    isInstallable,
    isInstalled,
    detectedPlatform,
    requestedPlatform,
    clearRequestedPlatform,
    install,
  } = usePWAInstall();
  const [modalOpen, setModalOpen] = useState(false);
  const [modalPlatform, setModalPlatform] = useState<DevicePlatformId | null>(null);

  useEffect(() => {
    if (requestedPlatform) {
      setModalPlatform(requestedPlatform);
      setModalOpen(true);
    }
  }, [requestedPlatform]);

  const handleCloseModal = () => {
    setModalOpen(false);
    setModalPlatform(null);
    clearRequestedPlatform();
  };

  if (isInstalled && !modalOpen) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (isInstallable) {
            install();
          } else {
            setModalPlatform(detectedPlatform || 'ios');
            setModalOpen(true);
          }
        }}
        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
        aria-label={
          isInstallable
            ? 'Install LedgerFlow application on this device'
            : 'View download links for iOS, Android, Windows, and Linux'
        }
      >
        <Download className="w-4 h-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
        {!compact && <span>{isInstallable ? 'Install App' : 'Get App'}</span>}
      </button>

      <DeviceDownloadsModal
        open={modalOpen}
        onClose={handleCloseModal}
        initialPlatform={modalPlatform}
        detectedPlatform={detectedPlatform}
        isInstallable={isInstallable}
        onTriggerNativeInstall={install}
      />
    </>
  );
};
