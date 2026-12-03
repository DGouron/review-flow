# Frontend cutover

## Status: implemented

## Context

The master plan (`docs/plans/244-frontend-clean-architecture-migration.plan.md`) migrated the dashboard to a Clean Architecture TypeScript + Vite frontend (`src/frontend`) lot by lot (244 to 253, 255, 256, 259). Until this lot the new index page was a preview served at `/dashboard/app.html`, while `/dashboard/` still served the legacy `src/dashboard/index.html` and its ~70 untyped browser modules. Every lot report has a "lot 254" section listing what to delete or fold.

This lot makes the new page the dashboard and removes the legacy frontend: page swap, static assets moved under `src/frontend`, legacy code, tests and factories deleted, tooling and docs updated. No backend route, WebSocket message or server presenter changes.

## Rules

### Page swap

- `src/frontend/app.html` becomes `src/frontend/index.html` (Vite page `index`); it is served at `/dashboard/` and `/dashboard/index.html`
- `/dashboard/app.html` no longer exists
- `/` redirects to `/dashboard/`, `/setup` to `/dashboard/setup.html`, `/stats?path=…` to `/dashboard/stats.html?path=…` (unchanged)
- `/dashboard/setup.html` and `/dashboard/stats.html` are unchanged

### Static assets

- `styles.css`, `shell.css`, `vendor/lucide-local.js` and `vendor/anime.esm.min.js` live in `src/frontend/public/` (the Vite `publicDir`) and keep their URLs `/dashboard/styles.css`, `/dashboard/shell.css`, `/dashboard/vendor/…`
- the pages and the worktrees slot keep referencing them relatively (`styles.css`, `vendor/lucide-local.js`, `vendor/anime.esm.min.js`)
- `dist/dashboard/` is produced by `vite build` alone; `scripts/copyAssets.mjs` is gone
- the server serves one folder under `/dashboard/`: `dist/dashboard`, both from the build (`dist/main`) and from the sources (`yarn dev`, `src/main`)

### Legacy removed

- `src/dashboard/` no longer exists
- no test reads a `src/dashboard` file or imports `@/dashboard`; tests mixing backend and legacy dashboard assertions keep their backend assertions
- `src/tests/factories/` no longer exists; `src/tests/helpers/entityBuilder.ts` (duplicate of `src/tests/builders/entityBuilder.ts`) is gone

### Tooling

- root `tsconfig.json` no longer allows JavaScript
- coverage no longer excludes `src/dashboard/**`
- oxlint and oxfmt ignore the vendored scripts at their new location
- no guardrail still mentions `src/dashboard` or `@/dashboard`

### Docs

- docs, rules, skills and agents point at `src/frontend` instead of `src/dashboard` / `views/dashboard`
- the feature tracker lists lots 244 to 259 as implemented; the master plan is `implemented`

## Scenarios

- dashboard: {built server} GET `/dashboard/` → 200, the new shell page (`<script type="module" src="/dashboard/assets/index-…js">`)
- index: {built server} GET `/dashboard/index.html` → 200, same page
- preview gone: {built server} GET `/dashboard/app.html` → 404
- assets: {built server} GET `/dashboard/styles.css`, `/dashboard/shell.css`, `/dashboard/vendor/lucide-local.js`, `/dashboard/vendor/anime.esm.min.js` → 200
- bundles: {built server} every `/dashboard/assets/*` referenced by `index.html`, `setup.html`, `stats.html` → 200
- redirects: GET `/` → `/dashboard/`; GET `/setup` → `/dashboard/setup.html`; GET `/stats?path=/a b` → `/dashboard/stats.html?path=%2Fa%20b`
- static root from the build: {main directory `dist/main`} → served folder `dist/dashboard`
- static root from the sources: {main directory `src/main`} → served folder `dist/dashboard`
- legacy gone: {repository} `src/dashboard` absent; grep `@/dashboard` / `src/dashboard` in `src/` → no match
