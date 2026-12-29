# Phase 8.15 — Controlled component heights and internal scrolling

User approved the controlled-height follow-up to Phase 8.14. This is an opt-in presentation change, not a new financial feature.

- `CardScrollBody` is a shared, keyboard-focusable vertical scroll region. Dashboard's recent transactions, upcoming subscriptions, budget progress and savings goals use it. Their headings and View all links remain outside the body; the subscription due notice also stays outside. Grid siblings stretch to the same height within each row on wider screens. Body maximum is clamp(160px, 42dvh, 320px); short contents remain short unless the grid stretches a sibling.
- `DataTable` gains an optional `bounded` prop, adopted by Transactions, Subscriptions and Activity. The scroll viewport grows naturally up to clamp(200px, 55dvh, 560px). Native sticky column headings stay at the top of the scroll region; the toolbar/search/filters and pagination remain visible outside it within the shared rectangular TablePanel. Both horizontal and vertical overflow can scroll locally.
- Existing history table height limits, monthly chart plot sizing and horizontal overflow, summary-grid row alignment, form/dialog behavior, and normal record card heights remain unchanged. No globally fixed height or document-level overflow hiding. Vertical scrolling may continue to the page at the edges of the new scroll regions.
- Existing dashboard record selection limits and financial values, page sizes, sorting, filters, actions, dates, routes, databases and backups are preserved. No extra dependencies.

## Verification pending
Source and Git scope review only; no lint, typecheck, tests, builds, CI/CD, or deployments initiated. Verify desktop/tablet/phone, light/dark mode, short and long lists, keyboard focus/scroll, sticky headers, horizontal table access and page scrolling at region boundaries. Check 25/50/100 records and table row actions. Exact rendered heights and alignment remain unverified. The new caps intentionally preserve compact short lists rather than forcing every card to a fixed pixel height.
