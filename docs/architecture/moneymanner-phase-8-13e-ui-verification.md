# Phase 8.13E — UI consistency regression review

Approved U01–U15. Implementation completed on dev; this is a source-level review, not a runtime acceptance report.

## Shared component ownership

- UI: Card, MetricCard, DataTable, Pagination, Modal, DialogHeader/Body/Footer, Progress, StatusBadge, ActionMenu and existing input primitives.
- Patterns: SummaryGrid, RecordCard, FinancialProgressCard, SectionHeader, FilterToolbar, FinancialAmount, ResponsiveRecords, FormDialog and ReportingPeriodSelect.
- Charts: IncomeExpenseChart (Dashboard and Reports) and CategoryBreakdown (Reports). No chart dependency. Dashboard's last-six-month trend and Reports' year-to-date trend remain separate from the selected summary period.
- Feature views own calculations, record selection, form validation, mutations and data safety. No schema, backup, route or financial-domain changes. Main table defaults 25/50/100; small histories retain existing size and selection. Activity retains database-backed pagination; full-ledger filtering remains on Transactions.

## Final refinements

Prevent child shrink in independently scrollable dialog bodies; keep the structured outer dialog overflow visible for its directly portaled floating panels while the content wrapper clips/scrolls internally. Browser verification is mandatory, particularly Safari/iOS. Loan payment errors now show inside the form. Explicit Goals and Subscriptions refresh invalidates the display cache. Reports invalidates a pending request synchronously on period changes. Pagination derives its range in a pure helper; date formatting rejects invalid calendar dates instead of rolling them forward. Four presentation tests were prepared and included in npm test, not executed.

## Local acceptance — all pending

| Area | Required checks |
|---|---|
| Automated | Stop dev server; npm run lint; npm run typecheck; npm test; npm run build. Fix failures before production release. |
| Dashboard and Reports | Single/multiple currencies; short and long amounts; zero data; change period rapidly; summary matches report dates; six-month vs year-to-date chart labels and exact values; full-width sections. |
| Tables | Transactions, Subscriptions, Activity: 25/50/100, last page, empty results, search and reset; desktop sticky header, horizontal scroll, mobile page scroll; row actions and linked-entry restrictions. |
| Cards | Accounts, Budgets, Goals, Loans, Recurring: responsive grids, negative balances, progress and status, long labels, histories, all actions. |
| Forms | Add/edit/repay/contribute, complex two-column desktop and single-column mobile, required fields, long validation errors, persistent buttons, keyboard/Escape/outside dismissal, nested confirmations, focus return and busy state. |
| Popovers | Select and date controls in scrolled dialogs, narrow/mobile viewport, Safari/iOS, touch and keyboard, reduced motion. |
| Settings | Appearance, currency, local and Drive backup/restore, safety-copy requirement, Demo Space restrictions. |
| Cross-feature | No changed financial calculation or persisted value; compare account balances, report totals and exported/restored records. |
| Performance | Repeat cold/warm sidebar navigation in local production; demo 750/2000/10000 rows; monitor browser console. |

Verify light/dark/system on desktop 1280×800 and 1440×900, tablet/iPad and phone. Specialized backup dialogs, dropdown internals and unrelated app-shell behavior were retained rather than rewritten. No claim of pixel-perfect rendering or measured performance. No lint/typecheck/test/build/CI/CD/deploy executed; automatic Vercel deployment activity not independently rechecked. Release remains gated on successful user-run checks and explicit approval.
