# MoneyManner phase 3 — backup safety and origin migration

- Keep IndexedDB name/schema, canonical format and versions, Drive folder and filenames, and OAuth configuration unchanged.
- Complete replacement requires all 13 canonical collections, including intentionally empty arrays. Partial sync snapshots remain valid for non-destructive sync validation only.
- Signed opening balances are allowed; other amounts remain non-negative. Recurring category IDs are restored as IDs, not labels.
- Complete web exports retain actual generated ledger rows and original web category labels (optional webCategory metadata); narrower cross-platform exports retain their previous default. Mobile parity is not verified. Older backups that omitted generated ledger rows cannot safely reconstruct historical account/category assignments. Use a fresh complete backup from the updated old-origin app. Do not invent missing historical transactions.
- Both restore sources use the same preflight and confirmation. Safety export and replacement occur within a single IndexedDB write transaction; an export failure or thrown callback aborts replacement. Browser download initiation cannot prove the file was saved.
- Before cutover: confirm domain availability and Google OAuth authorized JavaScript origins; keep old origin accessible; export and verify a fresh complete JSON backup; restore in a clean browser profile on the new origin; reconcile counts, per-currency balances, transfers, loan/subscription/goal history and settings; verify Drive access using the existing OAuth client. Keep the original backup and old origin accessible; do not force redirects.
- No production domain assignment or deployment here. Automated checks and a real-browser migration rehearsal are required before cutover.
