# Phase 8 stabilization, pass 1
- Atomic CSV accepted-batch import with stable IDs, duplicate recheck under write lock, paired transfers, currency/date validation and activity inside the same transaction. UI preview still preliminary; verify locally.
- Subscription payment requests carry the billing cycle and revision shown by the dialog. Duplicate live billing dates are rejected.
- Ordinary transaction and transfer creation/update hold account and ledger locks together; activity failure after a committed write is logged rather than reported as a failed financial write. Other domain write races remain for follow-up.
- Compact navigation: six core destinations, collapsible Commitments, direct Settings; Activity, About and Privacy accessible from Settings. Existing URLs retained.
- Subscription alerts now include all overdue and upcoming seven-day cycles.
- No financial record migration, main merge, build, test or deployment. Further restore, loan, recurring and UX work remains pending.
