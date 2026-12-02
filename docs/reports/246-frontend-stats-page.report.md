# Stats page — report

Spec: `docs/specs/246-frontend-stats-page.md` (implemented). Plan: `docs/plans/246-frontend-stats-page.plan.md`.

## Delivered

- `src/frontend/stats.html` + `src/frontend/main/stats.main.ts`, registered in `vite.config.ts`, served at `/dashboard/stats.html` (the server `/stats?path=…` redirect is untouched).
- Module `src/frontend/modules/stats/`: entities (report, projects, reader preferences, developer filter, gateway contracts), 5 use cases, 3 gateways (`stats.http`, `serverLanguage.http`, `readerPreferences.storage`), 9 presenters (content, KPIs, breakdown, insights, header, chart list, chart scenes, review activity, reviews per month), 2 views, 1 controller, composition, translations (both languages, copied verbatim from `i18n.js`).
- Legacy removed: `src/dashboard/stats.html`, `statsPage.js`, `statsBars.js`, `statsInsights.js`, `statsFormat.js` and their 4 tests (grep-verified as used only by `stats.html`). Kept: `statsCharts.js` (index uses `drawGradeTrendChart`), `quality.js`, `constants.js`, `i18n.js`, `icons.js`, `shellPreferences.js`, `html.js`.

## Parity checklist

| Behavior | How it was checked |
|----------|--------------------|
| Content markup | Temporary test: legacy `renderStatsPageHtml` vs new presenter + view on 6 payloads × en/fr → byte-identical except `onclick="filterScoreTrend('x')"` → `data-action="filter-score-trend"` |
| Chart drawing | Temporary test: legacy `drawGradeTrendChart` / `drawReviewActivityChart` / `drawReviewsPerMonthChart` on a recording context vs new scene + `paintChart` on 19 datasets (0 to 200 reviews, several widths, dpr 2) → identical canvas call sequence |
| Whole page | Headless Chromium screenshots of the legacy page (Lucide switched to the vendored file) and the built page against the same fake API: en full report, fr full report, 420 px wide, no `?path=` → pixel-identical PNGs (same SHA-1) |
| Boot order, language resolution, text size, project selector, navigation, filter chips in place, resize redraw, recalculate (success / failure), escaping | Acceptance test `246-frontend-stats-page.acceptance.test.ts` (16 scenarios) + controller unit tests |

The parity tests imported the legacy JS (not type-checkable from the frontend test program) and were removed before commit.

## Deviations (all invisible to the reader)

- Icons: vendored `vendor/lucide-local.js` instead of `unpkg.com/lucide@latest` (the allowed difference). All icons of the page exist in the vendored set.
- Inline handlers replaced by `data-action` delegation: chips (`filter-score-trend`), recalculate button (`recalculate-stats`), project select (`switch-project`, `change` event). Ids and classes unchanged.
- `console.error` diagnostics of the legacy page (load / recalculate failures) are not kept; the visible behavior on failure is the same.
- The `/api/stats?path=` payload is validated with Zod against the server contract (`StatsSummaryPresenter` & co.). A summary that does not match it now shows `Error loading stats`, where legacy rendered it with `—` / `0` fallbacks. The server always sends the full contract.
- Navigation uses `location.assign(url)` instead of assigning `location.href` (same history entry).
- The controller mounts on an element map (`StatsPageElements`: page, content, select, button, four labels) rather than a single `ViewRoot`, because the page writes into its static header.

## Shared pieces added (new files, no existing foundation file edited)

- `src/frontend/shared/charts/canvasScene.ts` — `CanvasCommand` display list and `CanvasScene` type.
- `src/frontend/shared/charts/canvasSceneRecorder.ts` — records canvas-2D-like calls as commands (pure, used by chart presenters).
- `src/frontend/shared/charts/chartCanvas.ts` — `ChartCanvas` / `CanvasDrawingContext` seam, `paintChart` (hi-dpi sizing + replay), `chartWidthOf`.
- `src/frontend/shared/charts/chartPrimitives.ts` — palette, fonts, 180 px frame, smooth bezier path, count grid, area + line, points, no-data message.
- `src/frontend/shared/charts/gradeTrendChart.ts` — `gradeTrendSeries` + `gradeTrendScene`: the successor of `drawGradeTrendChart` for the index developer sheet lot.
- `src/frontend/shared/quality/qualityGrade.ts` — `QUALITY_GRADES`, `gradeRank`, `DEFAULT_TARGET_GRADE`, `parseQualityGrade`, `gradeOfReviewEvent` (grade part of legacy `outcomeOfReviewEvent`; verdict / `qualityViewOf` not ported).
- `src/frontend/shared/format/statNumber.ts` — `formatStatNumber`, `localeOf`, `formatPeriodDay`.
- `src/frontend/shared/foundation/elementQuerySeam.ts` — `QueryableRoot` / `ToggleableElement`: toggle class and ARIA state in place (chips keep focus). Test fake: `src/tests/stubs/frontend/fakeQueryableViewRoot.stub.ts`.
- Test kit: `recordingCanvas.stub.ts` (records canvas calls, resizing wipes them like a real canvas), `memoryStorageArea.stub.ts`, `fakeStatsPageBrowser.stub.ts`, `helpers/frontend/canvasSceneQueries.ts`, `helpers/frontend/statsPageHarness.ts`.

Edited outside the module: `vite.config.ts` (+1 page entry).

## Server presenters vs client logic

The client does not duplicate the summary, category or insight computations: it only words and formats what `StatsSummaryPresenter`, `BugsByCategoryPresenter` and `KeyInsightsPresenter` send. It does re-derive, from raw `stats.reviews`: the grade of events recorded before verdicts (mirror of the server rule, now in `shared/quality`), the developer list, the weekly activity buckets and the grade trend series. The server also sends fields the page never reads: `analyticsHeader.prsReviewed / bugsCaught / averageReviewTime`, the French `label` of category bars and every `emptyMessage`.

## Legacy bugs noticed (kept, not fixed)

1. Blocking trend inverted: the server sets `trend.blocking = 'up'` when blocking findings **decrease** (`statsSummary.presenter.ts` `computeTrend`), but the page treats `down` as good, so an improvement shows a red rising arrow "Rising on the last 5 reviews".
2. Area under the grade trend and reviews-per-month curves: `moveTo(baseline)` is followed by the smooth path's own `moveTo`, which starts a new subpath; the fill is a diagonal wedge instead of the area under the curve (visible in the screenshots).
3. Review activity buckets use the local calendar year with the ISO week (`2025-12-29` → `2025-W01`), so year-boundary weeks sort and merge wrongly; it also mixes local time (activity, date labels) with UTC (grade trend weeks).
4. `stats.noKeyInsights` and `stats.noReviews` are French in the English dictionary.
5. With no server and no stored language the page stays English while `<html lang="fr">`.
6. The ratio screen-reader text (`80% additions, 20% deletions`) and `~3.1/MR` are not translated.
7. A failed recalculation gives no visible feedback (button re-enabled only); backfill progress messages are not shown on this page.

## Verification

- `yarn verify`: typecheck (3 programs) + lint (0 errors) + format + **703 files / 5784 tests passed**.
- `yarn build`: green; `dist/dashboard/stats.html` + `assets/stats-<hash>.js` (35.6 kB, 11 kB gzip) + shared chunk; `vendor/lucide-local.js` is copied by `copyAssets.mjs` and loaded before the module.
- Coverage of `src/frontend/**`: 94.2 % statements, 87.9 % branches; the stats module and shared charts are at 100 % lines except `main/stats.main.ts` (composition root, like `app.main.ts`).

## For later lots

- Index developer sheet (lot 250): draw the grade trend with `paintChart(canvas, ratio, (width) => gradeTrendScene({ series: gradeTrendSeries(events), targetGrade, noDataMessage }, width))`; events are `TrendReviewEvent` (`shared/charts/gradeTrendChart.ts`).
- Queue / PR panel (248, 249): `shared/quality/qualityGrade.ts` holds grades and the legacy grading rule; verdicts, `latestOutcomeOf` and `qualityViewOf` still need porting.
- App shell (247): the stats module resolves the reader language (server first, then `review-flow-language`) and the text size itself; a shared shell-preferences piece can replace it later.
- Any page with canvas charts can reuse `shared/charts` (display list + replay); the recording stub makes canvas output testable call by call.
