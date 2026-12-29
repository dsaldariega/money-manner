# Phase 8.12E — Architecture regression coverage and release gate

Status: source changes and regression coverage prepared on dev; no lint, typecheck, tests, build, browser benchmark, deployment or production promotion performed. All acceptance results are pending.

## Architecture baseline

- Next.js App Router: one shared root layout with grouped workspace and public routes; 14 URL paths retained.
- Shared shell: sidebar, header, mobile drawer, content area and footer composed independently; route state in the navigation hook, theme in provider, notifications/onboarding separate.
- Feature views: under src/features, shared UI under src/components/ui.
- Persistence: feature repositories with compatibility exports; unchanged database schema and names. Domain functions remain independent. Display-only cache is bounded by actual database instance, date, query and arguments; writes, backups, imports and financial validation are uncached.
- Portable backups: src/backup; retain BudgetNest format, Drive paths and existing preference keys. Historical sample JSON stays supported. No PondoTa changes.

Source review corrected date rollover during in-flight cached reads, workspace checks before deferred reads, notification race invalidation and onboarding database-open error handling. No new financial policy. New tests cover shared/rejected/invalidation-racing cache reads, direct writes, explicit refresh, personal/demo isolation, pending workspace changes and route/menu contracts. These tests have not run.

## Local automated checks (required)

Stop any running development server because typecheck removes .next. From the repository root:

```bash
git checkout dev
git pull origin dev
npm run lint
npm run typecheck
npm test
npm run build
npm run start
```

Run commands individually, retain the first failure and fix before proceeding. Use npm ci if dependencies are absent or lockfile changed. Use npm run dev separately to compare development navigation, not concurrently on the same port. Do not publish or deploy just to measure navigation.

## Browser acceptance (all pending)

| Area | Expected verification |
|---|---|
| Navigation | All nine sidebar destinations; Settings, Activity, About, Privacy, Terms; quick-add; browser back/forward; reload and direct URL. Cold and warm route changes, rapid A/B/C switching, click current route while pending, keyboard and modified clicks. Latest route is visible and shell remains interactive; no stranded spinner. |
| Mobile | Drawer closes on navigation; Escape/outside dismiss; no layout shift or clipping; focus restored; iOS Safari and desktop/tablet/mobile viewport checks. |
| Loading | One consistent content-area indicator; no forced fade; slow destination errors recover via retry. Compare first and repeated visits in dev and local production. |
| Theme | Existing saved light/dark/system preference, first paint, storage change, OS theme change, reload. |
| Data reuse | Repeat navigation between dashboard/accounts/transactions/reports within 30 seconds; verify correct balances after direct writes, repository mutations, CSV import, restore, focus and cross-tab changes. Cache never used for financial authorization. |
| Workspace | Seed 750/2000/10000 entries; reset only demo; exit/reopen; switch back/forward with browser history; backup guards; personal records unchanged. |
| Financial | Run Phase 8.11 matrix: actual vs planned cutoff, transfers, budgets, goals, loan repayment, subscription, recurring, CSV and currency separation. |
| Compatibility | Restore a disposable legacy JSON backup; compare record counts, IDs, amounts and linked histories. Verify sample JSON, optional Drive and explicit safety-copy workflow. |
| Performance | Measure first and repeated navigation, filtering, CSV and reset using the three demo sizes. Note device, browser, build mode and timings; no speed claim based on code alone. |
| Release | Verify no hydration/runtime console warnings, build route output, accessibility, analytics privacy, authorized domain/OAuth and safe old-origin migration plan. |

See moneymanner-phase-8-11-regression-verification.md for detailed earlier financial and responsive acceptance. Prior limitations remain: full-ledger client pagination, deferred automatic goal status reconciliation, unconfirmed earlier React use()/suspense warning, and unmeasured actual performance. No runtime verification or production readiness claim. Phase 9 requires successful local results and explicit release approval.
