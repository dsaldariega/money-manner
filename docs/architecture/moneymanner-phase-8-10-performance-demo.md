# Phase 8.10 — Performance, onboarding and Demo Space

Welcome is a single choice: Start fresh (dismiss only, never erase) or Explore demo (open existing sample data or seed the standard dataset). Existing welcome preferences and personal data checks remain. The demo database and workspace switching mechanism are unchanged.

Demo Settings supports 750, 2,000 and 10,000 ledger entries, including transfer legs and linked entries. The seed retains existing fictional accounts, linked histories and 12-month baseline, then fills ordinary transactions deterministically. An existing demo opens without replacement; changing size requires an explicit confirmed reset. Old seeds remain supported.

Sample CSV generation is visible only in Demo Space and checks the actual database name. New sample CSV IDs are marked and rejected by personal CSV import. Normal export/import and the empty template are unchanged; older unmarked CSV files are not retroactively altered.

Notifications query actual expenses through the existing transaction-date index and skip the query when no active budgets exist. Contributions and expenses are grouped before aggregation. Account balances group ledger entries and retain transaction dates; transaction history no longer duplicates ledger state or repeatedly sorts on filter changes. Dashboard trends group once by month and recurring counts group once by rule. No index/schema migrations. Transaction history still loads its full ledger for filtering, balances and export; database-backed paging and measured device performance are not claimed.

Local checks not executed. Verify first-run/dismissal/reopen, all sizes, old demo preservation, reset/exit isolation, CSV guards and normal CSV workflows, planned account balances, notifications and large datasets on target devices. No merge, deployment or CI execution requested.
