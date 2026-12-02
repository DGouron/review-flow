# Stats page — plan

## Status: implemented

Spec: `docs/specs/246-frontend-stats-page.md`. Master plan: `docs/plans/244-frontend-clean-architecture-migration.plan.md`. Pattern: `docs/plans/244-frontend-foundation.plan.md`.

## Layout

```
src/frontend/
├── stats.html                                   # static header (same ids/classes), vendored lucide, legacy CSS (vite-ignore)
├── main/stats.main.ts                           # composition root: adapters, browser ports, composeStats(...).mount(elements)
├── shared/
│   ├── charts/canvasScene.ts                    # CanvasCommand display list + CanvasSceneRecorder (pure)
│   ├── charts/chartCanvas.ts                    # ChartCanvas seam + paintChart (hi-dpi setup, replay)
│   ├── charts/chartPrimitives.ts                # palette, fonts, smooth bezier path, no-data message, y grid
│   ├── charts/gradeTrendChart.ts                # grade trend series + scene (shared with the index developer sheet)
│   ├── foundation/elementQuerySeam.ts           # QueryableRoot / ToggleableElement (in-place chip toggling)
│   ├── format/statNumber.ts                     # formatStatNumber, localeOf, formatPeriodDay
│   └── quality/qualityGrade.ts                  # QUALITY_GRADES, gradeRank, DEFAULT_TARGET_GRADE, gradeOfReviewEvent
└── modules/stats/
    ├── stats.composition.ts / stats.translations.ts
    ├── entities/       statsReport.ts, statsProject.ts, readerPreferences.ts, developerFilter.ts, statsPageLocation.ts,
    │                   stats.gateway.ts, serverLanguage.gateway.ts, readerPreferences.gateway.ts
    ├── usecases/       readTextSize, resolveReaderLanguage, loadStatsProjects, loadStatsReport, recalculateStats
    └── interface-adapters/
        ├── gateways/   stats.http.gateway.ts, serverLanguage.http.gateway.ts, readerPreferences.storage.gateway.ts
        ├── presenters/ statsHeader, statsContent, statsKpis, statsBreakdown, statsInsights, statsCharts,
        │               reviewActivityChart, reviewsPerMonthChart
        ├── viewModels/ statsHeader, statsContent, statsChart
        ├── views/      statsHeader (project options, label), statsContent
        └── controllers/statsPage.controller.ts
```

## Steps (double loop)

1. Acceptance test `src/tests/acceptance/frontend/246-frontend-stats-page.acceptance.test.ts` (RED): real `composeStats`, `FetchHttpClient(fakeFetch)`, `ManualScheduler`, fake page elements, fake browser window (frames, canvases, navigation).
2. Shared pieces (TDD): `statNumber`, `qualityGrade`, `canvasScene`, `chartCanvas`, `chartPrimitives`, `gradeTrendChart`.
3. Module inside-out: entities → use cases (stub gateways) → presenters (real `DictionaryTranslator`, en + fr) → views → gateways (`FetchHttpClient` + fake fetch, `WebStorage` over a fake area) → controller (`FakeViewRoot`, fakes) → composition.
4. Page: `src/frontend/stats.html`, `main/stats.main.ts`, `vite.config.ts` entry; delete `src/dashboard/stats.html` and the stats-only legacy modules + tests.
5. Parity: legacy markup (`renderStatsPageHtml`) and legacy chart drawing (`statsCharts.js` on a recording context) compared with the new output by a temporary test, removed before commit.

## Decisions

- Charts: presenters compute a display list (`CanvasCommand[]`) per width, a 1:1 port of the legacy drawing calls; the controller replays it through `paintChart` on the canvas found by a browser port. Geometry is tested without a canvas; the replay is tested with a recording context.
- The developer filter toggles the chips in place through `QueryableRoot` (new seam file) instead of re-rendering, so the focused chip keeps focus — legacy behavior.
- Language and text size are resolved by the module (server setting → storage) and applied through the controller's browser port, which also switches the page `DictionaryTranslator`.
- `drawGradeTrendChart` is the known cross-lot seam: its series + scene live in `src/frontend/shared/charts/gradeTrendChart.ts` for the index developer sheet lot.
