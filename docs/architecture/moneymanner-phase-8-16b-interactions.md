# MoneyManner Phase 8.16B — Shared controls and interaction patterns

Approved scope: U07–U10. Retain the application shell and visual identity from Phase 8.16A.

- Preserve button dimensions while busy; improve required-field labels, select value announcements, validation styling and calendar keyboard navigation. Preserve current control values and constraints.
- Route form Cancel, close, Escape and backdrop through one modal close request. All ten existing shared financial form instances participate. An edit triggers an inline discard confirmation, with Continue editing as the first focused choice. The guard conservatively tracks edit events (including custom select/date changes) rather than comparing business records; it does not intercept successful save or apply to unrelated dialogs.
- Reuse ScrollRegion for sidebar, floating panels and structured dialog bodies; preserve native scrolling and existing table/chart/card bounds.
- Replace page-transition spinners with layout-shaped skeletons, respecting reduced motion; retain contextual spinners for data and operations. Explicitly classify feedback in six financial feature views; retain the legacy toast fallback for compatibility. Pause toast dismissal on mouse hover or keyboard focus.
- Shared confirm and drawer close buttons use the existing close animation. Existing direct-action and save handlers are not rewritten.
- Financial rules, routes, database/storage contracts, backup compatibility, dependency versions and deployment configuration are unchanged. Feature-view edits are limited to shared Cancel and feedback wiring. No lint, typecheck, tests, build or CI initiated; visual and accessibility verification remain pending.
