# LedgerFlow

LedgerFlow is a modular, cross-platform personal finance and budget analytics web application built with **React 19**, **TypeScript**, **Tailwind CSS v4**, **Recharts**, **Express**, **WebSockets**, and **Firebase Firestore**. It is designed for real-time bank account syncing via OAuth2, custom spending categorization, long-term trend visualization, savings goal tracking, automated alerts, dark mode, and WCAG AA accessibility.

---

## Table of Contents

- [Key Capabilities](#key-capabilities)
- [Download & Install by Device](#download--install-by-device)
- [Architecture & Project Structure](#architecture--project-structure)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Environment Configuration](#environment-configuration)
- [Contributor Guide](#contributor-guide)
- [Verification & Quality Checks](#verification--quality-checks)
- [Publishing to GitHub](#publishing-to-github)
- [License](#license)

---

## Key Capabilities

- **Real-Time Bank Syncing & OAuth2**:
  - PKCE OAuth2 authorization flow (`/api/oauth/bank/url` and `/auth/bank/callback`) with server-side token exchange.
  - Live WebSocket transport (`/ws`) broadcasting sync lifecycle and incoming transaction events across devices.
  - Signed webhook receiver (`/api/webhooks/bank-events`) validated via HMAC-SHA256.
  - Server-side CSV statement parser (`/api/bank/parse-statement`) with automatic category suggestions.
- **Spending & Cashflow Visualizations**:
  - **6-Month Spending Trajectory** (`Recharts` line chart) comparing monthly spending against your 6-month average and budget baseline.
  - **Cashflow & Spending Trend** bar visualization (`30D`, `3M`, `6M`).
  - **Category Allocation Breakdown** donut and budget utilization bars.
  - Accessible **Data Table** toggle on every chart for screen-reader and keyboard inspection.
- **Custom Categorization, Goals & Automated Alerts**:
  - User-defined expense, income, and savings categories with custom color markers and monthly caps.
  - Savings goals with target-date projections and milestone tracking.
  - Automated alert rules (`budget_threshold`, `goal_milestone`, `surplus_sweep`) evaluated against live ledger activity.
- **Cross-Platform PWA & Accessibility**:
  - Installable Progressive Web App (`vite-plugin-pwa`) for **iOS**, **Android**, **Windows**, and **Linux** with offline status detection.
  - Dark/Light mode toggle, High Contrast mode, Reduced Motion mode, `112.5%` scaled typography, skip links, `:focus-visible` outlines, and ARIA live announcements.

---

## Download & Install by Device

LedgerFlow ships as a cross-platform Progressive Web App with offline caching and standalone window launch. Use the direct link for your device:

| Platform | Direct Install Link | Requirements & Install Steps |
| :--- | :--- | :--- |
| <img src="./docs/assets/icons/ios.svg" alt="iOS" width="22" height="22" align="absmiddle" />&nbsp;&nbsp;**iOS & iPadOS** | [Install on iOS](https://ledgerflow-3552.ai.studio/?install=ios) | Open in **Safari** → tap **Share** → **Add to Home Screen**. |
| <img src="./docs/assets/icons/android.svg" alt="Android" width="22" height="22" align="absmiddle" />&nbsp;&nbsp;**Android** | [Download LedgerFlow.apk](https://github.com/Naveen71201/LedgerFlow/releases/latest/download/LedgerFlow.apk) · [Web App](https://ledgerflow-3552.ai.studio/?install=android) | Download `LedgerFlow.apk` to your `Downloads` folder (or browse [Releases](https://github.com/Naveen71201/LedgerFlow/releases)), or open in **Chrome** → **Install app**. |
| <img src="./docs/assets/icons/windows.svg" alt="Windows" width="22" height="22" align="absmiddle" />&nbsp;&nbsp;**Windows (10/11)** | [Install on Windows](https://ledgerflow-3552.ai.studio/?install=windows) | Open in **Microsoft Edge** or **Chrome** → click the address-bar **Install** icon. |
| <img src="./docs/assets/icons/linux.svg" alt="Linux" width="22" height="22" align="absmiddle" />&nbsp;&nbsp;**Linux** | [Install on Linux](https://ledgerflow-3552.ai.studio/?install=linux) | Open in **Chrome / Chromium / Brave** → **Install**, or download `ledgerflow.desktop` from the in-app setup modal. |

Inside the app (`https://ledgerflow-3552.ai.studio`), you can also open **Accessibility → Download Links by Device** or click **Get App** in the top bar to download `LedgerFlow.apk`, copy shareable device links, or download the Linux `.desktop` launcher.

### Android APK Build & Re-Download

- The repository includes an Android Trusted Web Activity wrapper under `android/` and a GitHub Actions pipeline in `.github/workflows/build-android-apk.yml`.
- Whenever changes are pushed to `main` (or manually triggered via **Actions → Build & Release Android APK → Run workflow**), GitHub builds a signed `LedgerFlow.apk` and publishes it to [GitHub Releases](https://github.com/Naveen71201/LedgerFlow/releases).
- Once downloaded on Android, `LedgerFlow.apk` stays in your device's **Files → Downloads** folder so you can reinstall anytime even if you uninstall the app.

---

## Architecture & Project Structure

For detailed API endpoints, WebSocket message schemas, and security rules, see [docs/API_ARCHITECTURE.md](./docs/API_ARCHITECTURE.md).

```text
.
├── server.ts                          # Express HTTP server, Vite dev middleware, and WebSocket host
├── server/
│   ├── oauth.ts                       # PKCE OAuth2 state manager and server-side token exchange
│   ├── statementParser.ts             # CSV statement normalization and category matcher
│   ├── types.ts                       # Shared backend TypeScript contracts
│   └── ws.ts                          # Selective /ws WebSocket registry and broadcaster
├── src/
│   ├── App.tsx                        # Responsive app shell, sidebar/mobile nav, theme & a11y state
│   ├── index.css                      # Tailwind v4 dark variant, typography tokens, a11y utilities
│   ├── types/finance.ts               # Domain types aligned with firebase-blueprint.json
│   ├── lib/
│   │   ├── firebase.ts                # Firebase Auth/Firestore init and structured error handlers
│   │   └── formatters.ts              # Intl currency, date, and identifier helpers
│   ├── hooks/
│   │   ├── useFinanceData.ts          # Real-time Firestore listeners, mutations & alert evaluation
│   │   ├── useRealtimeSync.ts         # Auto-reconnecting WebSocket client & OAuth popup listener
│   │   ├── usePWAInstall.ts           # Cross-platform PWA install prompt hook
│   │   └── useOnlineStatus.ts         # Network connectivity state hook
│   └── components/
│       ├── AuthGate.tsx               # Google Sign-In landing view
│       ├── ErrorBoundary.tsx          # React error boundary for resilient recovery
│       ├── OfflineIndicator.tsx       # Offline status banner
│       ├── PWAInstallButton.tsx       # Install prompt & iOS Safari setup modal
│       ├── charts/
│       │   ├── CashflowChart.tsx
│       │   ├── CategoryBreakdownChart.tsx
│       │   └── MonthlySpendingLineChart.tsx
│       ├── modals/
│       │   └── AddTransactionModal.tsx
│       └── views/
│           ├── OverviewView.tsx
│           ├── AccountsSyncView.tsx
│           ├── TransactionsView.tsx
│           ├── CategoriesView.tsx
│           ├── GoalsAlertsView.tsx
│           └── SettingsAccessibilityView.tsx
├── android/                           # Android Trusted Web Activity (TWA) Gradle project
├── .github/workflows/                 # CI pipeline building & releasing signed LedgerFlow.apk
├── docs/
│   ├── API_ARCHITECTURE.md            # Developer onboarding & API specification
│   └── assets/icons/                  # Cross-platform SVG badges for README download links
├── firebase-blueprint.json            # Firestore entity & path intermediate representation
├── firestore.rules                    # Production Eight-Pillar Firestore security rules
├── firestore.rules.test.ts            # Adversarial security payload specification
├── security_spec.md                   # Data invariants and threat model spec
└── scripts/generate-pwa-icons.mjs     # Zero-dependency PNG icon generator for PWA targets
```

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Recharts, Lucide Icons
- **Backend**: Express 4, Node.js 22+, `ws` WebSocket Server
- **Database & Auth**: Firebase Authentication (Google Sign-In) & Cloud Firestore
- **PWA & Tooling**: Vite 8, `vite-plugin-pwa`, Workbox, ESLint (`@firebase/eslint-plugin-security-rules`)

---

## Getting Started

### Prerequisites

- **Node.js 22+** (supports native TypeScript execution for `server.ts`)
- **npm** or **bun**
- Valid `firebase-applet-config.json` in the project root

### Installation & Local Run

```bash
npm install
npm run dev
```

The full-stack Express + Vite server runs on `http://localhost:3000`.

### Regenerating PWA Icons

```bash
node scripts/generate-pwa-icons.mjs
```

---

## Environment Configuration

Copy `.env.example` to `.env` for local runs (never commit `.env`):

| Variable | Required | Description |
| :--- | :--- | :--- |
| `APP_URL` | Yes (Prod) | Public origin used to build `<APP_URL>/auth/bank/callback`. |
| `BANK_OAUTH_CLIENT_ID` | Optional | OAuth2 Client ID for your Open Banking aggregator. |
| `BANK_OAUTH_CLIENT_SECRET` | Optional | Server-only OAuth2 Client Secret. |
| `BANK_OAUTH_AUTHORIZE_URL` | Optional | Provider authorization endpoint URL. |
| `BANK_OAUTH_TOKEN_URL` | Optional | Provider token exchange endpoint URL. |
| `BANK_OAUTH_SCOPE` | Optional | Space-separated read scopes (default: `accounts:read transactions:read balances:read`). |
| `BANK_WEBHOOK_SECRET` | Optional | HMAC-SHA256 secret for verifying `X-Webhook-Signature` on `/api/webhooks/bank-events`. |

---

## Contributor Guide

We welcome pull requests for new analytics visualizations, bank connectors, localization, and accessibility improvements.

### Workflow

1. **Branch from `main`**:
   ```bash
   git checkout -b feat/<short-descriptive-name>
   ```
2. **Follow Modular Boundaries**:
   - Place new REST/WebSocket handlers in `server/` and document them in `docs/API_ARCHITECTURE.md`.
   - Place new data visualizations in `src/components/charts/` with both light/dark mode support and an accessible **Data Table** toggle.
   - Place new workspace views in `src/components/views/` and wire routes in `src/types/finance.ts` and `src/App.tsx`.
3. **Keep Schema & Security Synchronized**:
   - Whenever adding or modifying Firestore fields, update `firebase-blueprint.json`, `src/types/finance.ts`, and `firestore.rules` together.
   - Never expose secrets with `VITE_` prefixes or store auth tokens in `localStorage`.
4. **Accessibility & Styling Standards**:
   - Pair every surface and text class with `dark:*` variants.
   - Never convey status by color alone; include clear text labels or icons.
   - Maintain `tabular-nums` (`font-mono tabular-nums`) on financial figures and ensure interactive targets are at least `40px` (`44px` on mobile).
5. **Commit Style**:
   Use clear, imperative commit messages (e.g., `feat: add recurring bills forecast chart`, `fix: handle empty CSV rows gracefully`).

---

## Verification & Quality Checks

Run all checks before opening a pull request:

```bash
npm run lint          # TypeScript type-check (tsc --noEmit)
npm run lint:rules    # ESLint validation on firestore.rules
npm run build         # Production Vite + PWA bundle build
npm start             # Run production Express server (node server.ts)
```

---

## Publishing to GitHub

This repository is initialized on branch `main`. To push to your GitHub repository:

```bash
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

---

## License

This project is open source under the [MIT License](./LICENSE).
