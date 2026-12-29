# Local database

IndexedDB via Dexie is the authoritative financial store. Existing schema, database names and migration versions are preserved.

## Responsibilities

- `local-database.ts`: database definition and workspace selection.
- `repositories/base.ts`: generic record access, timestamps, IDs and shared transaction validation.
- `repositories/{accounts,account-deletion,transactions,categories,budgets,goals,loans,subscriptions,recurring,activity}.ts`: feature persistence and atomic financial operations.
- `repository.ts` and `account-repository.ts`: existing compatibility exports. Existing callers and tests do not need to change.
- `view-queries.ts` and `read-cache.ts`: display-only query reuse for mounted feature views and notifications. Never use cached values to authorize mutations, validate imports or create backup snapshots.
- `csv-import.ts`, `demo-data.ts`, `migration.ts`: existing specialized operations.

Cached results live only in memory, scoped to the actual database object and query parameters, including local date. Committed Dexie writes, data-change events, focus/visibility restoration and explicit refresh invalidate the cache. In-flight reads are shared and invalidated results are retried. The cache expires after 30 seconds and retains at most 24 query keys per database instance; returned values are cloned to protect the cached results from caller mutation.

No additional storage or dependency is required. This is not an offline sync engine or a new financial source of truth.

Regression coverage for display-query reuse, invalidation and workspace boundaries lives in `src/database/__tests__/read-cache.test.ts`. The cache is a display optimization only; runtime validation remains required.
