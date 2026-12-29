# Phase 8.14 — Layout density and responsive containment

Approved L01–L12. All four implementation sections (A–D) are included in this presentation-only update.

## A — Shared spacing
- Main page inset: 16px on mobile, 24px from the small breakpoint; vertical padding 16/20px.
- Feature section gaps: 16px, 20px in wider containers (previously 24/32px). Standard cards: 16px padding; compact cards: 12px; summary cards: 12/16px. Shared grid gap: 12px. Record body gap: 8px; card section gap: 12px.
- Dashboard featured balance minimum height reduced from 176px to 144px; no fixed maximum. Decorative icons use 36px. Interactive controls retain their prior sizing, including 44px action targets. Existing typography and theme colors unchanged.

## B — Width and overflow
- Feature roots, card/table surfaces and summary grids explicitly use full available width with min-width zero and max-width 100%. TablePanel owns the single rectangular frame enclosing toolbar, table, and footer. Only DataTable's scroll viewport can overflow horizontally. Main lists retain normal page scrolling, history tables retain bounded vertical scrolling.
- Scroll viewport width is contained independently of its intrinsic grid/plot width. The existing table minimum widths and chart month-track minimum widths are retained. Chart plot region is keyboard focusable with an accessible label; legend and exact values are outside the scroll area. Scrollbars appear on overflow according to browser settings. No global page overflow hiding and no horizontal scrolling added to ordinary cards, category breakdowns, or forms.
- Embedded table filters and actions share a row only on wider content containers; narrower widths wrap naturally. Table search, filters, actions, states and pagination stay inside one frame.

## C — Feature polish
All eleven feature roots adopt the shared section gaps. Account, budget, goal, recurring and settings grids use the shared grid spacing. Account balance presentation removes an internal redundant divider. Transaction account overview is compact. Dashboard list rows and empty states fit their content, report sections use smaller gaps, loan details and goal actions use tighter spacing, and Settings reduces nested card padding. Existing form spacing and financial safeguards are retained.

## D — Verification
Source and Git scope review only. No lint, typecheck, tests, builds, CI/CD or deployment performed. No financial/domain calculations, database files, persisted data, routes, backup formats, theme colors, dependencies or action handlers changed. Verify actual left/right boundaries and document scroll width in desktop (1280/1440px), tablet and mobile (320–430px), light/dark mode, long labels, large currency amounts, multiple currencies, table horizontal scrolling, 25/50/100 rows, chart month labels and exact values, dropdown keyboard/focus and history dialogs. Precise pixel alignment, runtime overflow and actual visual density remain unverified. Release remains subject to user-run checks.
