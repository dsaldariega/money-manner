# Phase 8.7 — Modern Botanical design system

Approved decisions D01–D32; this commit is limited to Phase 8.7 and retains the existing navigation and financial workflows.

- Preserve the established palette and introduce dedicated transfer, income/expense text, information and progress tokens. Improve control border visibility in both appearances. Keep legacy CSS aliases. Use semantic colors in shared progress, alerts and toasts.
- Use Inter, responsive 28–32px page headings, 32–44px hero figures, 24–28px secondary figures and tabular numerals. Cards use 20/24px padding, buttons 44px, fields 48px. Keep the existing 10/16/20px radii. Reduce decorative card treatment.
- Reuse FloatingPanel for action menus, align to the trigger end, clamp to the visual viewport, and support Escape, Tab and arrow-key navigation. Select Home/End skip disabled options. Date controls identify current date and invalid state.
- Retain native dialog top-layer semantics. Escape/backdrop dismissal animates when motion is allowed; parent-driven unmounts (including save and explicit cancel) remain immediate. Extending exit transitions to those call sites requires a later controlled lifecycle refactor.
- New users default to System appearance; explicit Light/Dark/System cookies and legacy local storage keys remain intact. Initial system theme first-paint and cross-browser popup positioning need local browser verification.
- No database, ledger, backup, OAuth, analytics, route, dependency or deployment configuration changes. Existing color aliases and storage identifiers remain. Detailed page redesign, financial fixes, calendar month/year jump redesign and large-data work are deferred to their respective phases.

## Verification (not executed)
Check light/dark/system (including a fresh browser profile and existing stored preferences), large figures, card density at target viewports, modal Escape/backdrop and reduced motion, dropdown disabled options, keyboard menu navigation, focus restoration, Safari/Chrome floating menus and scrolling, alerts and toast contrast. Verify existing forms and confirmation workflows. Run lint, typecheck, tests and build locally only when approved. No runtime claims are made.
