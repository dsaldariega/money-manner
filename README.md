# MoneyManner

**MoneyManner** (formerly BudgetNest) is a simple personal finance manager for organizing accounts, income, expenses, loans, savings, budgets, and financial commitments.

*Manage money your way.*

The web app is built with **Next.js, React, TypeScript, Tailwind CSS, Lucide, and IndexedDB (Dexie)**. Financial records are stored in the browser on the device where you use the app. A MoneyManner account or hosted financial-data backend is not required for normal use.

## Features

- **Dashboard** — review account balances, cash flow, spending, budget progress, savings goals, and recent activity.
- **Accounts** — organize cash, bank, e-wallet, credit, and investment accounts, each with its own currency and balance.
- **Transactions** — record income and expenses, filter transaction history, and manage paired transfers between accounts.
- **Budgets** — set category limits for an account and track weekly, monthly, yearly, or custom periods.
- **Savings goals** — set targets and track contributions and progress.
- **Loans** — maintain loan details, estimated installments, outstanding principal, and repayment history.
- **Subscriptions** — track recurring services, billing dates, payments, and renewal status.
- **Recurring schedules** — manage planned transactions and explicitly generate entries when they are due. Schedules do not create transactions automatically.
- **Reports** — review income, expenses, net cash flow, category breakdowns, and monthly trends. Each currency is reported separately; no foreign-exchange conversion is applied.
- **Activity and notifications** — review local activity history and in-app feedback.
- **Import and export** — import/export supported transaction CSV files and create or restore complete versioned JSON backups.
- **Appearance** — choose light, dark, or system appearance (default for new users).
- **Demo Space** — isolated fictional workspaces with 750, 2,000 or 10,000 ledger entries. Existing demo data is retained until an explicit reset.
- **Planned activity** — future-dated entries remain visible but do not count toward actual balances, budget spending or reporting until their dates.

## Data storage and privacy

- The browser's **IndexedDB** database is the source of truth for web financial records.
- Normal app workflows do not require an Express API, Supabase project, MoneyManner-hosted financial database, or mandatory user account.
- Data is local to the browser profile and device. Clearing browser site data, losing the browser profile, or losing the device can remove records.
- MoneyManner does not connect to banks or e-wallets, fetch balances automatically, or initiate payments.
- Keep regular backups in a private, secure location.

### Backups and Google Drive

MoneyManner supports portable, versioned JSON backups and a separate CSV workflow for transaction portability.

Optional Google Drive backup is **user-initiated** and stores dated backup files in a normal, user-visible `BudgetNest` folder in the user's Google Drive. It is a backup destination—not a live database or synchronization service.

Important limitations:

- JSON backups are **not encrypted**. Anyone who obtains an unprotected backup file may be able to read its financial records.
- Drive backup is not automatic, scheduled, or live synchronization.
- Local and Drive restore both validate and preview a complete backup, require confirmation, and request a safety download before replacing an occupied workspace. Always verify a separate backup before restoring.
- Disconnecting Google Drive does not delete local browser data.
- Mobile SQLite backup/restore parity is not implied by the web Drive workflow.

### Rebrand and data compatibility

The public brand and repository name changed to MoneyManner. Existing database identifiers, backup formats (`budgetnest.sync-snapshot`), browser preference keys, and Google Drive folder and filename conventions remain unchanged for compatibility. A new browser origin has separate IndexedDB storage: export a backup from the old origin and restore it on the new origin only after the migration workflow has been validated. Do not delete or redirect the old origin before users can access their existing data.

The development branch uses Tailwind CSS v4 and Lucide across all pages; Material UI and Emotion have been removed. Current public brand assets live in `public/brand/`, and the Next.js application icon lives in `src/app/icon.svg`. Unreferenced historical artwork was removed from the active source tree; Git history retains the previous versions. Build and browser validation, analytics and production domain cutover remain separate steps.

## Tech stack

- Next.js 16 and React 19
- TypeScript
- Tailwind CSS v4 and Lucide React
- Dexie / IndexedDB for browser persistence
- Node.js test runner with `tsx` and `fake-indexeddb` for local/domain/database tests

## Getting started

### Requirements

- Node.js **22.13 or later in the Node 22 line** (or a newer supported Node version; Tailwind v4 native packages require Node 20.19+, 22.13+, or 23.5+)
- npm

### Install and run

```bash
git clone https://github.com/dsaldariega/money-manner.git
cd money-manner
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Optional Google Drive configuration

Google Drive backup is optional. To configure it, provide a Google OAuth client ID:

```env
NEXT_PUBLIC_GOOGLE_DRIVE_CLIENT_ID=your_google_oauth_client_id
```

Add the variable to a local `.env.local` file for development or to the deployment environment. Do not commit secrets or private credentials. The app's ordinary local financial workflows do not depend on this setting.

## Validation

Run these commands from the repository root:

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

On Windows PowerShell, use `npm.cmd` if the local execution policy blocks the `npm.ps1` script:

```powershell
npm.cmd test
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
```

A successful source update or CI trigger alone does not establish that the app has passed these checks. Also manually verify key workflows, backup/restore behavior, and desktop/mobile layouts in a running browser.

## Project structure

```
src/
  app/                 Next.js routes and shared root layout
  components/          Shared layout, UI, feedback and providers
  features/            Feature-specific views and workflows
  hooks/               Shared React hooks
  database/            IndexedDB schema, modular repositories and display queries
  domain/              Framework-independent financial rules
  backup/              Portable backups, restore, Drive, CSV and contracts
  lib/                 Shared application utilities
docs/
  architecture/        Architecture decisions, audits, and phase notes
```

Other important files:

- `package.json` — scripts and dependencies
- `package-lock.json` — reproducible npm dependency lockfile
- `next.config.ts` — Next.js configuration
- `tsconfig.json` — TypeScript configuration

## Development workflow

- `dev` is the development branch.
- `main` is reserved for production.
- Keep implementation work and verification on `dev`; promote to `main` only when explicitly approved.
- Prefer one focused commit per implementation phase.

## Important note

MoneyManner is a personal finance tracking tool, not a bank or financial institution. It does not provide financial, tax, or investment advice. Verify important records independently and never store banking passwords, card PINs, or other banking credentials in the app.

## Vercel Web Analytics

The production-only Analytics component is integrated using @vercel/analytics 2.0.1. Enable Web Analytics for the existing Vercel project before the approved production deployment. It requires VERCEL_ENV=production, and sends only page-view events on static app routes with query strings and fragments removed. It respects browser opt-out and privacy signals. See Settings > Privacy preferences and the privacy policy. No financial data or custom events are sent. Local and preview runs do not mount the tracker. Verify network requests and the analytics dashboard only after the approved release. See https://vercel.com/docs/analytics/quickstart and https://vercel.com/docs/analytics/privacy-policy.

## Phase 8 verification

Before releasing, complete the local lint, typecheck, test and production build checks. See `docs/architecture/moneymanner-phase-8-11-regression-verification.md` for the current release checklist and `docs/architecture/moneymanner-phase-8-final-verification.md` for earlier verification notes. Transactions CSV exports are spreadsheet-safe and include a version marker; JSON backups remain the full-fidelity format. Populated workspace restore requires selecting a verified safety copy of the current records. Legacy loans remain tracker-only until separately reconciled.


For the current architecture and release gate, see [`Phase 8.12E — Final verification`](docs/architecture/moneymanner-phase-8-12e-final-verification.md). The earlier Phase 8.11 financial verification matrix remains applicable. All runtime acceptance checks are pending until executed locally.


UI consistency and release verification: see [Phase 8.13E — UI regression review](docs/architecture/moneymanner-phase-8-13e-ui-verification.md). Existing Phase 8.12E architecture and Phase 8.11 financial checks still apply. All runtime checks remain pending until executed locally.
