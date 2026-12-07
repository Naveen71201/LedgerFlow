export type DevicePlatformId = 'ios' | 'android' | 'windows' | 'linux';

export const ANDROID_APK_DOWNLOAD_URL =
  'https://github.com/Naveen71201/LedgerFlow/releases/latest/download/LedgerFlow.apk';

export const ANDROID_RELEASES_PAGE_URL =
  'https://github.com/Naveen71201/LedgerFlow/releases';

export interface DevicePlatformSpec {
  id: DevicePlatformId;
  name: string;
  targetDevices: string;
  requirements: string;
  actionLabel: string;
  steps: string[];
  cliCommand?: {
    label: string;
    command: (appUrl: string) => string;
  };
}

export const DEVICE_PLATFORMS: DevicePlatformSpec[] = [
  {
    id: 'ios',
    name: 'iOS & iPadOS',
    targetDevices: 'iPhone · iPad',
    requirements: 'Safari 16.4+ · Standalone Web App',
    actionLabel: 'Open iOS Setup',
    steps: [
      'Open the direct LedgerFlow link below in Safari on your iPhone or iPad.',
      'Tap the Share icon in the Safari toolbar.',
      'Scroll down and select Add to Home Screen, then tap Add.',
    ],
  },
  {
    id: 'android',
    name: 'Android',
    targetDevices: 'Phones · Tablets · APK & PWA',
    requirements: 'Android 6.0+ APK · Chrome Web App',
    actionLabel: 'Install / APK',
    steps: [
      'Click Download LedgerFlow.apk above to save the installer file directly to your device Downloads folder (it remains in Files -> Downloads even if you uninstall the app later).',
      'Tap the downloaded LedgerFlow.apk file and allow installs from your browser or file manager if prompted.',
      'Or install immediately without an APK: open the direct link below in Chrome, open the ⋮ menu, and tap Install app / Add to home screen.',
    ],
  },
  {
    id: 'windows',
    name: 'Windows',
    targetDevices: 'Windows 10 · Windows 11',
    requirements: 'Microsoft Edge · Google Chrome',
    actionLabel: 'Install on Windows',
    steps: [
      'Open LedgerFlow in Microsoft Edge or Google Chrome.',
      'Click the Install LedgerFlow icon in the address bar, or open Browser Menu -> Apps -> Install this site as an app.',
      'Pin LedgerFlow to your Taskbar or Start Menu, or launch directly with the command below.',
    ],
    cliCommand: {
      label: 'Launch standalone window (PowerShell)',
      command: (appUrl) => `Start-Process msedge "--app=${appUrl}"`,
    },
  },
  {
    id: 'linux',
    name: 'Linux',
    targetDevices: 'Ubuntu · Fedora · Arch · Debian',
    requirements: 'Chromium · Google Chrome · Brave',
    actionLabel: 'Install on Linux',
    steps: [
      'Open LedgerFlow in Chrome, Chromium, or Brave and click the install icon in the address bar.',
      'Or download the .desktop launcher below into ~/.local/share/applications/ so LedgerFlow appears in your system app launcher.',
    ],
    cliCommand: {
      label: 'Launch standalone window (Terminal)',
      command: (appUrl) => `chromium --app="${appUrl}" &`,
    },
  },
];

export function isValidPlatformId(value: string | null): value is DevicePlatformId {
  return value === 'ios' || value === 'android' || value === 'windows' || value === 'linux';
}

export function detectCurrentPlatform(): DevicePlatformId | null {
  if (typeof navigator === 'undefined') {
    return null;
  }
  const ua = navigator.userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) {
    return 'ios';
  }
  if (/android/.test(ua)) {
    return 'android';
  }
  if (/win32|win64|windows/.test(ua)) {
    return 'windows';
  }
  if (/linux/.test(ua) && !/android/.test(ua)) {
    return 'linux';
  }
  return null;
}

export function getAppOrigin(): string {
  if (typeof window !== 'undefined' && window.location.origin) {
    return window.location.origin;
  }
  return 'https://ledgerflow-3552.ai.studio';
}

export function getDeviceDownloadUrl(platform: DevicePlatformId): string {
  return `${getAppOrigin()}/?install=${platform}`;
}

export function buildLinuxDesktopEntry(appUrl: string): string {
  return [
    '[Desktop Entry]',
    'Version=1.0',
    'Type=Application',
    'Name=LedgerFlow',
    'Comment=Personal Finance & Budget Analytics',
    `Exec=xdg-open "${appUrl}"`,
    'Icon=accessories-calculator',
    'Terminal=false',
    'Categories=Office;Finance;',
    'StartupNotify=true',
    '',
  ].join('\n');
}
