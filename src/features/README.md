# Feature modules

Each feature owns its page view and feature-specific components. Route entry points live in `src/app/(workspace)`; shared UI lives in `src/components/ui`. Shared hooks and providers are separate. Use `src/domain` for pure financial rules, `src/database` for persistence and `src/backup` for portability. Keep feature modules small and extract components only where responsibilities justify it.

Phase 8.12A reorganizes existing screens without changing financial or navigation behavior. Subsequent phases split the shell, modularize repositories and optimize data loading.

The repository and layout refactors are now organized under `src/database/repositories` and `src/components/layout`. Feature views use shared display queries in `src/database/view-queries.ts`; write operations remain direct repository calls. See the final Phase 8.12E verification guide before release.

Shared UI contracts live in `src/components/ui`, composed page patterns in `src/components/patterns`, and financial chart presentation in `src/components/charts`. Features own their calculations, data fetching, validation and action handlers. See the Phase 8.13E verification guide before release.
