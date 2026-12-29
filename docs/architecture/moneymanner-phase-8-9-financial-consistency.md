# Phase 8.9 — Financial consistency

Shared CSV planner distinguishes exact IDs (including tombstones) and transfer group IDs from possible matching details. Potential duplicates require explicit review by transaction or transfer pair. Final import validates again within an atomic write transaction. New unreviewed matches are skipped and reported. Invalid entries are excluded from the preview candidate set; direct invalid batches still fail atomically.

Actual budgets and goal contribution progress stop at the local date. Transactions label future entries Planned and offer an actual/planned filter. Dashboard recent activity excludes planned entries, showing their count separately. Shared reporting periods now include this month, last month, last 90 days, this year and all time; the legacy quarter API remains for compatibility. Report trend is year-to-date through today, dashboard trend remains six calendar months.

Archive blocks active goals, active subscriptions/schedules and unpaid loans (including paused loans). Budgets are spending limits, not payment obligations. No automatic account reassignment. Account deletion preview identifies counterpart transfer entries and affected accounts; goal deletion preview counts contributions. Existing cascade/tombstone rules remain unchanged.

Savings contribution-as-expense, legacy tracker-only loans and actual subscription payment dates are preserved. Existing stored records, IDs, backup formats and database schemas remain unchanged. Future contributions do not immediately complete a goal; existing manually or previously completed statuses are not rewritten. Automatic date-rollover status reconciliation remains a separate concern.

Repository/form errors are shown in the affected transaction/account dialog. Shared monetary summation is applied to dashboard, transaction, goals, reports and loan summary totals; no new rounding of persisted legacy amounts. Loan amortization and subscription estimates retain their established calculation rules.

No runtime checks executed. Verify CSV reviewed/unchecked matches, duplicate IDs/tombstones, invalid/paired transfers, planned amounts and notifications, report date boundaries and currency separation, archive blockers and cascading deletion on a disposable workspace. No merge or deployment.
