# Phase 8.13A — Shared UI component foundation

Approved U01–U15. This phase establishes reusable presentation contracts without changing financial calculations, persistence, routes, backup formats or dependencies. Modern Botanical colors, Inter, existing CSS tokens and current visual hierarchy remain.

## Extended primitives
- Card supports optional padding and selected surface; existing default remains.
- MetricCard supports optional icon/detail, inline or stacked layout, semantic value tones and multiple independent currency figures. Existing featured dashboard card props remain supported.
- DataTable supports legacy string headers and row children, optional column definitions, explicit widths/header alignment, controlled sorting, density, accessible region labels, empty/loading/error rows and footer slot. TableCell supplies explicit cell alignment and numeric styling; the feature remains responsible for rendering rows and sorting data. Existing className applies to the scroll region, including height restrictions.
- Pagination exports DEFAULT_PAGE_SIZE (25) and PAGE_SIZE_OPTIONS (25/50/100); existing controlled page sizes remain valid. Feature defaults change in Phase 8.13B, not here. No DB paging changes.
- Progress supports income/expense/transfer tones as well as old states; this fixes the Reports prop type mismatch without changing the report calculations. StatusBadge adds an informational tone.
- Modal accepts explicit size and opt-in structured content while retaining legacy wide/drawer behavior. DialogHeader, DialogBody, DialogFooter and FormDialog support independent scroll body, visible actions, and wide forms using container queries. ConfirmDialog adopts the shared structure with existing callbacks and busy handling. Other feature forms migrate in 8.13D.

## Composed patterns
SummaryGrid, SectionHeader, RecordCard, FinancialProgressCard, FinancialAmount, FilterToolbar, ResponsiveRecords and ReportingPeriodSelect are reusable opt-in patterns in src/components/patterns. The display date helper formats date-only keys locally. Adopt patterns incrementally in 8.13B–D; chart sharing and Reports layout changes belong to 8.13C. No feature screen was rewritten in this phase. No new chart library or dependency.

Use semantic currency tones explicitly; never combine currency amounts. Do not change existing filtering, deletion safeguards, financial data, or pagination query behavior just to adopt a component. For table columns, use TableCell align as appropriate; sort controls call feature handlers and do not sort themselves. ResponsiveRecords owns state/layout presentation, not fetching. Existing page-specific workflows remain the source of truth.

## Verification
Source review and Git scope comparison only; lint, typecheck, tests, builds, CI/CD, browser and device checks not executed. Verify existing dashboard metrics, confirmation dialog scroll and focus, current table/row rendering, progress tones, pagination controls and light/dark responsive behavior locally after adoption. Actual rendered appearance and usability remain unverified. Phase 8.13B requires separate approval.
