# Phase 8.12D — Legacy code and asset cleanup

Approved architecture decisions A01–A11. Scope: remove unreferenced source artifacts and temporary compatibility code, without changing financial or navigation behavior.

## Removed

- The unused `src/assets/` tree (22 files): old BudgetNest logos and Material UI-era variants, legacy favicon/manifest/head-tag exports, old social preview, and unused React SVG wrappers (including the redundant MoneyManner monogram wrapper).
- The transitional `src/components/use-demo-mode.ts` re-export. The shared implementation remains at `src/hooks/use-demo-mode.ts`; the shell and known feature consumers already import that path.

All removed artwork remains available in Git history. Current `public/brand/` files and `src/app/icon.svg` remain unchanged.

## Reference review

Reviewed 86 application/UI/config files and 79 database/domain/backup TypeScript files, including tests, for removed-asset references, obsolete MUI/Emotion imports, the transitional demo-hook path and old sync paths. No application references to the removed asset tree were found. Confirmed package.json and package-lock.json contain no MUI or Emotion package references. No dependency changes were necessary.

## Deliberately retained

- `public/templates/budgetnest-sample-data.json`: Settings downloads this file and the portable restore regression suite reads it.
- Database names, storage keys, backup format, old Drive folder and filename conventions, legacy migration/adapter functions, and other BudgetNest compatibility identifiers.
- Repository compatibility exports (`repository.ts`, `account-repository.ts`): existing consumers/tests still use these entry points.
- Existing CSS token aliases, shared UI controls, historical architecture documentation and current public routes. Do not remove them solely on a naming match; a broader usage audit and browser verification are required.

## Verification status

Read-only source reference review and Git tree scope comparison only. No lint, typecheck, tests, builds, CI/CD or deployments executed. Local checks in Phase 8.12E must cover compilation, brand rendering, sample JSON download/restore, theme, personal/demo switching and all prior financial regression scenarios. PondoTa is unchanged.
