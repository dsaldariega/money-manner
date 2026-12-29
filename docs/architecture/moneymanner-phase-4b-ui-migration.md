# MoneyManner Phase 4B and supporting pages — Tailwind migration

Migrated the app shell, responsive desktop/mobile navigation, appearance picker, notification panel, local profile and Google Drive disconnect, session-scoped welcome flow and content-only navigation loading. Native modal and select primitives support the migrated screens. Activity, Reports, About & Help, Privacy, Settings, Google Drive backup UI, shared toast, and backup confirmation now use Tailwind and Lucide.

Original data readers, report and notification calculations, local storage keys, backup handlers and financial logic remain in place. Activity pagination clamps displayed page to available rows. Help text describes generated expense entries and the current backup locations. Settings uses a consistent local/Drive layout and refreshes the currency after restore.

Native dialogs, outside click/Escape/focus, responsive layout, toast timing, navigation transitions, and real Google Drive connection require browser verification. Tailwind Preflight stays disabled. MUI and Emotion remain installed for the remaining transactional pages and theme bridge.

Still pending: Dashboard, Accounts, Transactions, Budgets, Goals, Loans, Subscriptions, Recurring, the legacy MUI theme/provider, residual assets/styles, dependency removal, and full regression checks. No production deployment, domain assignment, database migration, or main branch update.
