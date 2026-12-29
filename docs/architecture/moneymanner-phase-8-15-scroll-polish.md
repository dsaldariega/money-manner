# Phase 8.15 follow-up — Equal dashboard card heights and scroll visibility

The four dashboard list cards now use one responsive outer height at the existing two-column container breakpoint (48rem): clamp(240px, 40dvh, 320px). All four, not merely the two cards in each row, align. The headings and subscription due notice stay outside the scrolling body. The single-column layout retains natural heights and existing capped list bodies.

Shared ScrollRegion handles native scroll events and reveals the native scrollbar thumb during scrolling, hiding it 800ms after the last event. There is no automatic scrolling, record truncation or altered data selection. Card bodies reserve scrollbar gutter space and add 8px inline-end breathing room; chart bottoms have 8px clearance. Table cells retain existing padding and sticky headers. Dashboard cards, shared data tables (including histories), and chart plots adopt this behavior; other app regions are unchanged. Native platform and forced-color accessibility settings may override scrollbar presentation. The reserved gutter prevents shifts, even while the thumb is invisible.

No financial logic, data, pagination, routing, or dependencies changed. No automated checks or deployments initiated. Browser verification pending: compare all four desktop card heights, narrow single-column behavior, scroll thumb reveal/hide, keyboard scrolling, long values, and table/chart overflow on Windows and iOS.

## Notification panel

Notifications use a 420px panel height capped by the existing viewport-aware max height, independent of the number of alerts. The header, active count, Clear all action and footer stay outside the shared ScrollRegion; the alert list scrolls vertically, with an 8px inset and reserved scrollbar gutter. The scrollbar thumb follows the shared 800ms idle-hide behavior. Existing alert generation, dismissal, navigation and appearance popover remain unchanged. Verify short viewports, keyboard scrolling, long alerts and light/dark mode locally; no automated checks or deployments initiated.
