# Phase 8.11 — Regression coverage and local verification

Status: source review and regression coverage prepared on dev. No commands, runtime checks, builds, deployment or production release executed. The checks below are required before release. Source changes do not imply passing tests.

## Local commands

From the repository root on dev, use npm ci if dependencies are not installed or the lockfile has changed. Stop the dev server before typecheck (it removes .next). Run:

```sh
git checkout dev
git pull origin dev
npm run lint
npm run typecheck
npm test
npm run build
npm run dev
```

Run each separately and retain its output. Resolve failures before release. Use npm.cmd in PowerShell if required. For a production-mode local smoke test, stop the dev server and use npm run start after a successful build. Do not manually set production Vercel analytics environment values for normal local testing.

## Regression coverage prepared

- CSV exact IDs/tombstones versus reviewed matching signatures, sample CSV personal rejection, invalid atomic batch and prior pair integrity.
- Actual/planned date cutoff for ledger, budgets, goal progress and indexed notifications; leap-month and rolling 90-day period definitions.
- Archive blocking and paused-goal reactivation; updated deletion impact contract for counterpart accounts.
- Exact demo sizes, unique IDs, linked contributions and transfer legs, reopening versus reset, previous personal isolation and backup guards.

Source review corrected archived-account reactivation guards for goals, subscriptions, recurring schedules and loans; improved dashboard quick-add empty-state routing and consistent date cutoff; reset modal inert state on cleanup and prevent duplicate CSV confirmation. No schema, backup or financial calculation model change.

## Manual acceptance matrix (all pending)

| Area | Steps / expected result |
|---|---|
| Baseline | Start with a disposable browser profile. Load existing legacy fixture backup and compare counts, IDs, balances, currencies and history against the original. |
| Onboarding | Fresh profile: Start fresh dismisses without deleting; Explore demo opens isolated standard data; close/reload does not re-open unexpectedly; existing data skips welcome. |
| Dashboard | Empty, single and multiple currencies; verify totals and period labels, six-month chart, all-currency safety, quick-add, back and refresh. |
| Accounts | Actual balances exclude tomorrow's transactions; archive fails for active commitments; pause eligible commitment, archive, reject resume until restore. Check counterpart deletion preview and confirm only in disposable data. |
| Transactions | Create/edit/delete, two-leg same-currency transfer, no cross-currency transfer, actual/planned filters, pagination (100 default), keyboard menus, CSV export/import/template. |
| CSV | Existing ID and tombstone skip; identical details different ID reviewed or skipped; transfer legs remain atomic; malformed input and precision errors visible; no partial invalid direct batch; marked demo sample rejected in personal workspace. |
| Budgets and goals | Future expenses/contributions excluded; anchored monthly/yearly/custom windows; decimal totals, contribution reversals and linked expenses. Existing manually completed goals not rewritten. |
| Loans | Legacy tracker-only vs integrated, flat/reducing balance, repayment history, principal/interest split, delete reversal, archived account restrictions. |
| Subscriptions and recurring | Actual paid date vs billing date, month-end progression, duplicate payment, pause/resume, generate due only after review, match/unlink and deletion. |
| Reports | Compare dashboard and report totals for month, last month, 90 days, year, all time; transfers and linked principal financing excluded; currencies separate; chart range differences intentional. |
| Settings | Light/dark/system, existing preferences, local JSON backup, verified safety copy, restore preview/rejection, Google Drive optional connect/disconnect and user-initiated backup on authorized origin. |
| Demo | Seed 750, 2000, 10000; check exact ledger count, histories, reopen preservation, explicit reset and cross-tab isolation. Personal export and restore remain guarded in demo; exit returns to unchanged personal data. |
| UI | Desktop 1440x900 and 1280x800; tablet 1024x768 and 768x1024; mobile 390x844 and 360x800; narrow 320px and wide 1920px. Keyboard focus, 44px controls, menus, Safari viewport clipping, reduced motion, modal escape/backdrop, long labels, large amounts, contrast. |
| Performance | Observe initial load, tab navigation, filters, CSV import and reset at all three demo sizes; record browser/device and measured latency; do not infer performance from source changes. |
| Privacy | Verify no financial records leave the browser except explicit export/Drive backup. Analytics remains production-only, no demo or financial data; verify after separately approved release. |

## Open release blockers / limitations

- All automated commands and browser acceptance checks remain unexecuted. No production readiness claim.
- Full-ledger transaction filtering remains client-side; benchmark 10,000 rows. Date-rollover automatic persisted goal status reconciliation remains deferred (actual progress uses cutoff).
- Prior React use()/suspense warning has no confirmed root cause. Capture full stack, browser and reproduction, installed Next/React versions and dev vs local production behavior. Do not suppress Strict Mode or warnings.
- System theme first paint, Safari menu placement, actual contrast and modal exit paths need browser verification.
- Legacy tracker-only reconciliation, final domain/OAuth cutover, analytics verification and public release version/tag are separate approvals. Keep original origin accessible; export and verify backup, restore on new origin and compare before any redirect.

Phase 9 is not authorized by completion of Phase 8.11. Require local results, outstanding-risk review and explicit approval before main promotion or deployment.
