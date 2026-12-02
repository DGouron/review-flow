# Stats page on the frontend Clean Architecture

## Status: implemented

## Context

Lot 246 of the dashboard migration (`docs/plans/244-frontend-clean-architecture-migration.plan.md`). The standalone stats page (`/stats?path=…` → `/dashboard/stats.html`) is a 145-line inline module script in `src/dashboard/stats.html` driving `statsPage.js`, `statsBars.js`, `statsInsights.js`, `statsFormat.js` and three canvas charts of `statsCharts.js` (with `quality.js` for grades). This lot rebuilds it as `src/frontend/stats.html` + `src/frontend/main/stats.main.ts` and the `stats` module, with zero functional change. It reads `/api/settings`, `/api/stats`, `/api/stats?path=…` and posts `/api/stats/recalculate`; the server is untouched.

The only allowed visible difference: icons come from the vendored `vendor/lucide-local.js` (like `index.html`) instead of `unpkg.com/lucide@latest`.

## Rules

### Page boot

- the text size stored under `review-flow-text-size` (`normal`, `large`, `xlarge`; anything else is `normal`) is applied to the document before anything is loaded
- the reader language is the server language from `/api/settings` when it is `en` or `fr`, and is then stored under `review-flow-language`; otherwise the stored language; otherwise the page stays in English and the document keeps `lang="fr"`
- once the language is known, the header labels are written: `Project statistics` (current view), `Back to dashboard`, `Recalculate`, `Project` (screen-reader label of the selector)
- the project selector is then filled from `/api/stats` (one option per project: value = path, label = project name, the project of `?path=` selected); when the request fails the selector stays empty
- the stats are loaded last; icons are drawn after the stats render and once more at the end of the boot

### Content states

- no `?path=` → `Load a project to see stats`
- the server answers without a summary (unknown project, invalid path) → `No statistics available`
- the request or its payload fails → `Error loading stats`

### Report

- title `Project statistics` and, when the summary has a period, `Reviews from {from} to {to} ({days} days)` with days written `14 May 2026` (en-GB) / `14 mai 2026` (fr-FR), in UTC
- five KPIs in this order: PRs Reviewed (meta `{commits} commits analysed`), Lines reviewed (meta `+{added} / −{deleted}`), Reviews ready (meta `{A+B} graded A or B`, trend badge), Bugs Caught (meta `{blocking} blocking · {warnings} important`, trend badge), Average time (meta `{total} of review in total`)
- figures are rounded, grouped by three with a narrow no-break space, negatives use `−`, a non-number is `—`
- a trend badge appears only for `up` or `down`: readiness `up` and blocking `down` are good (`is-good`), the opposite is bad (`is-bad`); the icon is `trending-up` / `trending-down` and the screen-reader text `Rising/Falling on the last 5 reviews`
- grade distribution: one bar per grade A→E, width = share of the total (rounded percent, 0 when the total is 0)
- bugs by category: one bar per server bar, width relative to the highest count, label translated from the category key; `No category data available` when empty or missing
- volume: commits, lines added (`+`), lines deleted (`−`), net lines, each with `~{average}/MR` when the average is known; additions/deletions ratio bar with `{a}% additions, {d}% deletions` for screen readers
- key insights: each card worded from `stats.insight.{key}.{variant}` and `.body` with its facts (integers grouped, decimals with one fraction digit in the reader locale, category translated, `change` = `+N%` for `up`/`rose`, `−N%` otherwise); `Aucun insight disponible pour le moment` when there is none
- every server value is escaped

### Charts (canvas, identical drawing)

- review activity (reviews per ISO week, last 12 weeks, bars) and grade trend (one point per judged review, weekly averages beyond 40, target grade B dashed line, 5-review moving average) are drawn only when the project has reviews
- reviews per month (trailing 12 months from the server) is drawn only when the analytics header exists and is not empty
- a chart takes the width of its card minus 24 px (460 px when unknown), is 180 px high and scaled to the device pixel ratio; `Not enough data` is drawn when a chart has nothing to show
- the charts are drawn on the next animation frame after the content renders, and redrawn on the next frame after each window resize

### Interactions

- the developer chips (`All` + each distinct reviewer, sorted) filter the grade trend: the clicked chip becomes `is-active` / `aria-pressed="true"`, the others not, and only the grade trend is redrawn; the content is not re-rendered (focus stays on the chip)
- choosing another project navigates to `/stats?path={encoded path}`
- `Recalculate` (only with `?path=`) disables the button and posts `{ path, backfill: true }`; on success the page reloads 1.5 s later; on failure the button is enabled again

## Scenarios

- no project: {no `?path=`} → content `Load a project to see stats`
- unknown project: {`/api/stats?path=/repo` answers `{ stats: null, summary: null }`} → `No statistics available`
- server down: {`/api/stats?path=/repo` rejects} → `Error loading stats`
- french reader: {`/api/settings` language `fr`} → labels `Retour au dashboard`, `Recalculer` + `review-flow-language` = `fr` + document `lang="fr"`
- stored language: {`/api/settings` fails, stored `fr`} → French labels
- project selector: {`/api/stats` lists `/repo/a` and `/repo/b`, page `?path=/repo/b`} → two options, `/repo/b` selected
- switch project: {select `/repo/a b`} → navigate to `/stats?path=%2Frepo%2Fa%20b`
- KPIs: {1200 reviews, 312 commits} → `1 200` + `312 commits analysed`
- period: {2024-02-12 → 2024-06-23, 132 days, fr} → `Reviews du 12 févr. 2024 au 23 juin 2024 (132 jours)`
- trends: {readiness up, blocking up} → one `is-good` and one `is-bad` badge
- category bars: {logic 20, security 5} → widths 100% and 25%
- insight: {reviewVolume down, 19 vs 139, −86%, fr} → `19 reviews sur les 30 derniers jours contre 139 sur les 30 précédents (−86%)`
- charts drawn: {project with reviews, analytics not empty} → activity, grade trend and reviews-per-month canvases painted on the next frame
- no reviews: {project without reviews, analytics empty} → no canvas painted
- filter: {click chip `alice`} → `alice` chip pressed, `all` released, only the grade trend repainted with alice's reviews
- resize: {window resized} → every chart repainted on the next frame
- recalculate: {click `Recalculate`, server answers 200} → button disabled + POST `{ path: "/repo", backfill: true }` + reload after 1.5 s
- recalculate failure: {server answers 500} → button enabled again, no reload
- escaping: {reviewer `<img src=x>`} → chip label `&lt;img src=x&gt;`

## Out of Scope

- the index page, which keeps importing `drawGradeTrendChart` from the legacy `statsCharts.js` until its own lot
- deleting `statsCharts.js`, `quality.js`, `constants.js`, `i18n.js`, `icons.js`, `shellPreferences.js`, `html.js` (still used by other legacy pages; lot 254)
- any server, route or presenter change
- fixing the legacy behaviors listed in the report

## Glossary

| Term | Definition |
|------|------------|
| stats page | `/dashboard/stats.html`, reached through `/stats?path=…` |
| canvas scene | The pure list of canvas drawing commands a chart presenter computes for a given width; the controller replays it on the real canvas |
| reader language | The language the page is written in: server setting first, then the browser copy |
