# Feature modules

Each feature owns its page view and feature-specific components. Route entry points live in `src/app/(workspace)`; shared UI lives in `src/components/ui`. Shared hooks and providers are separate. Use `src/domain` for pure financial rules, `src/database` for persistence and `src/backup` for portability. Keep feature modules small and extract components only where responsibilities justify it.

Phase 8.12A reorganizes existing screens without changing financial or navigation behavior. Subsequent phases split the shell, modularize repositories and optimize data loading.
