# MoneyManner Phase 8.16A — Application shell

Approved scope: U01–U06 (Botanical Finance Workspace). Preserve Modern Botanical, Inter, comfortable-compact spacing, existing routes, 264px desktop sidebar, 64/72px aligned shell headers and the 1200px drawer breakpoint.

- Group the existing nine direct navigation links: Overview, Manage money, Plan ahead, Commitments. Use the same groups in the desktop sidebar and mobile drawer; no new pages or nested menus. Keep Activity Log under Settings. The Recurring label remains unchanged until the approved later subphase.
- Add a compact desktop-only current-page indicator; keep the mobile brand and existing page headings.
- Keep the 144px appearance selector, add a selected checkmark, keyboard option navigation, focus restoration and anchored positioning.
- Keep the notification panel bounded at 420px (or less on short viewports), with a stationary header/footer and independently scrollable list. Group existing severities for presentation, distinguish loading, empty and failed states, provide retry, and keep keyboard focus stable when dismissing alerts.
- Preserve alert-generation thresholds, notification dismissal semantics, local data, routes, storage keys, backup contracts, dependencies and analytics. Clicking an alert still dismisses it and navigates to its existing destination.

Only this subphase is included. Shared-control and financial-page changes are deferred. No lint, typecheck, tests, builds, CI or deployment requested; live rendering and accessibility verification remain pending.
