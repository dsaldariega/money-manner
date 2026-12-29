# Phase 8.8 — Page-by-page redesign

Approved D01–D32; this phase applies the Modern Botanical foundation to existing screens without changing persisted financial behavior.

- Dashboard: full-width balance, income/expense/net income by currency (using the existing currency sum helper), recent records and upcoming bills first, budgets and savings below, trend last. Detailed categories remain in Reports. The Add transaction link passes a one-time intent consumed by the existing transaction manager after accounts load; no new save flow. No active account leads to Accounts.
- Accounts: balance-first summary; existing archive and delete controls unchanged.
- Transactions: compact selected-account balance or active-account count; labeled Data & CSV menu retains import, export, empty template and sample options. Sample relocation, duplicate review, actual/planned dates and validation fixes are deferred to their approved phases. Responsive row layout and financial amount colors.
- Budgets: emphasize remaining/over budget for active periods without changing spent/remaining computation. Goals: emphasize saved amount and target, reduce inline history to one entry, retain full history dialog.
- Loans: emphasize outstanding principal plus interest; retain existing payment history, interest/repayment rules and legacy tracker-only identification.
- Subscriptions: labeled payment action and responsive due indicators. Recurring: clarify review-before-generation and next scheduled date.
- Reports: detailed expense categories and trends use responsive currency sections instead of fixed-height scroll panels; calculations and period choices remain unchanged.
- Settings: align local/Drive backup presentation and related controls, without changing backup format, OAuth or restore behavior. Activity: readable spacing and viewport-aware mobile list.
- Existing navigation, routes, data schemas, financial repositories, analytics and dependencies remain intact. No implementation of later-phase financial corrections, onboarding or demo changes.

## Local verification (not executed)
Inspect every screen at desktop, tablet and phone widths, light/dark/system, zero/empty and multiple-currency states, large amounts, dashboard quick-add and browser back/refresh, CSV menu keyboard/file picker, budget and goal status, loan and subscription payment dialogs, recurring review, report category/trend completeness, activity pagination and backup controls. No lint, typecheck, tests or builds executed.
