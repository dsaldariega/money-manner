# MoneyManner — rebrand phase 2

Approved scope: public branding and design-system foundation on dev. Financial rules and persisted data remain unchanged.

- Display name: MoneyManner; formerly BudgetNest.
- Positioning: simple personal finance manager; tagline: Manage money your way.
- Mark: double-M monogram with a forest-green square, paired with a responsive wordmark.
- Assets: Next.js route favicon and SVG wordmark/mark sources in public/brand. Existing historical raster assets are retained, not used as new branding; regenerate raster/social assets during release preparation.
- Palette: forest #355C4A, sage #789B82, cream #F8F6EF, neutral ink #26352D, dark background #15221B. Semantic --mm-* CSS tokens bridge the current MUI implementation and later Tailwind migration; legacy CSS tokens remain available.
- Preserve IndexedDB database name, schema, legacy snapshot format, existing browser storage/event keys, Google Drive folder and backup filename conventions. Local downloadable filenames may use the new brand; import formats are unchanged.
- Do not change OAuth credentials, assign a domain, redirect the old origin, merge to main, or deploy production in this phase. The preferred domain is moneymanner.vercel.app, subject to availability and migration readiness.
- Tailwind and Lucide integration are Phase 4; financial/restore behavior changes are separate phases. Existing MUI components remain operational.

Validation required: npm ci, npm test, npm run typecheck, npm run lint, npm run build; manually check header, onboarding, favicon, light/dark appearance, and old JSON/CSV imports. Review any CI results before promotion. Trademark clearance and authoritative domain availability are not established.
