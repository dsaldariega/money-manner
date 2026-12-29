# MoneyManner Demo Space

Settings contains **Generate sample data**, which seeds an independent IndexedDB database named `BudgetNest-MoneyManner-Demo`. The existing `BudgetNest` database and its schema are unchanged. The current browser tab enters demo mode through session storage and a full document navigation; other personal tabs retain their own mode. The demo database is shared by demo tabs on the same origin. Switching out does not delete demo edits. Reset requires explicit confirmation and atomically replaces demo records only.

The seed uses calendar-relative fictional PHP data covering up to 12 months: four accounts, paired transfers, ordinary expenses, recurring salary, three budgets, two goals, linked contributions, two subscriptions and their payments, and an interest-free cash loan with linked repayments. There is also sample activity history. All date values are generated locally. The same financial screens and repositories are used in demo mode.

A visible banner identifies demo mode and provides an exit action. Personal JSON export, restore and Google Drive controls are unavailable in demo mode; backup and restore adapters also guard against using the demo database. Explicit transaction CSV export is still available for practicing transaction workflows; do not import those files into a personal workspace. Demo pageviews are excluded from analytics. Cross-tab refresh signals are scoped to the selected database.

Tests were added for the sample fixture's relationships, repeated generation, reset isolation and backup rejection. Run local lint, typecheck, test and build checks, then manually verify switching, reload/back, other tabs, demo reset, and personal backup access. No runtime checks have been executed yet.
