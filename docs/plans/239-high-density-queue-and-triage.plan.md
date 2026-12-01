# Implementation Plan — SPEC-239: Scale the review queue to 100+ pull requests per project with compact triage and on-demand drawer

**Spec**: `docs/specs/239-high-density-queue-and-triage.md`
**Status**: planned

```yaml
PLAN:
  scope: 239-high-density-queue-and-triage
  is_new_module: false

  ENTITIES: []
  # No new backend domain entities required (YAGNI):
  # Single-project PR tracking, dormant parking (SPEC-238), and per-project SLA
  # configuration/evaluation (SPEC-237) already expose all data via GET /api/mr-tracking.
  # SPEC-239 is purely a dashboard presentation, client-side triage, and shell ergonomics evolution.

  USECASES: []
  # No new backend use cases required:
  # All single and bulk actions map onto existing backend endpoints:
  # - POST /api/mr-tracking/followup (single + bulk follow-up on fix lane)
  # - POST /api/mr-tracking/nudge (accepts mrIds[] — single + bulk nudge on dormant lane)
  # - POST /api/mr-tracking/park & /unpark (accepts mrIds[] — SPEC-238)
  # - POST /api/mr-tracking/close-dormant (accepts mrIds[] — SPEC-238)
  # - POST /api/mr-tracking/brief (SPEC-232 5-section AI brief)
  # - POST /api/settings/language (language sync)

  GATEWAYS: []
  # No new backend gateways required.

  CONTROLLERS: []
  # No new HTTP/webhook/MCP controllers required.

  PRESENTERS:
    - name: constants (extended)
      file: src/dashboard/modules/constants.js
      test: src/tests/units/dashboard/modules/constants.test.ts
      input: "N/A (pure constants)"
      output: "localStorage keys for UI preferences"
      notes: >
        Add persistence keys alongside existing STORAGE_KEY_* constants:
        - STORAGE_KEY_LANGUAGE = 'review-flow-language'
        - STORAGE_KEY_TEXT_SIZE = 'review-flow-text-size'
        - STORAGE_KEY_QUEUE_DENSITY = 'review-flow-queue-density'

    - name: shellPreferences (new dashboard module — 1-to-1 unit test required)
      file: src/dashboard/modules/shellPreferences.js
      test: src/tests/units/dashboard/modules/shellPreferences.test.ts
      input: "raw storage strings | active preference value + translator t"
      output: "normalized preferences, localStorage read/write helpers, header toggle HTML strings"
      notes: >
        Single pure source of truth for persisted shell preferences (mirrors viewNavigation.js &
        tabBar.js localStorage try/catch isolation):
        1. Language (FR / EN):
           - SUPPORTED_LANGUAGES = ['fr', 'en']
           - normalizeLanguage(value) -> 'fr' | 'en' | null
           - readLanguage() / writeLanguage(language) using STORAGE_KEY_LANGUAGE
           - toggleLanguageValue(current) -> 'fr' | 'en'
           - renderLanguageToggleHtml(language, t) -> header segmented/pill button
             (`data-action="toggle-language"`, `aria-pressed`, showing active `FR / EN`).
        2. Accessibility text size (a/A):
           - TEXT_SIZES = ['normal', 'large', 'xlarge']
           - TEXT_SIZE_PERCENT = { normal: 100, large: 115, xlarge: 130 }
           - normalizeTextSize(value) -> 'normal' | 'large' | 'xlarge' (defaults to 'normal')
           - readTextSize() / writeTextSize(size) using STORAGE_KEY_TEXT_SIZE
           - nextTextSize(current) -> cycles normal -> large -> xlarge -> normal
           - textSizePercentOf(size) -> 100 | 115 | 130
           - renderTextSizeToggleHtml(size, t) -> header `a/A` button (`data-action="cycle-text-size"`,
             `aria-label` & `title` indicating current scale `Normal` / `Grand` / `Très grand`).
        3. Queue density (Compact / Confort):
           - QUEUE_DENSITIES = ['compact', 'comfortable']
           - DEFAULT_QUEUE_DENSITY = 'compact'
           - normalizeQueueDensity(value) -> 'compact' | 'comfortable'
           - readQueueDensity() / writeQueueDensity(density) using STORAGE_KEY_QUEUE_DENSITY.

    - name: queueKeyboard (new dashboard module — 1-to-1 unit test required)
      file: src/dashboard/modules/queueKeyboard.js
      test: src/tests/units/dashboard/modules/queueKeyboard.test.ts
      input: "KeyboardEvent-like descriptor + queue UI state snapshot"
      output: "typed shortcut command or null"
      notes: >
        Pure keyboard triage state machine (zero DOM coupling, 100% unit-testable):
        - isEditableTarget(target): true when target is INPUT, TEXTAREA, SELECT, or contentEditable
          (guarantees typing `j`/`k`/`x`/`/` in search input or Ember chat never triggers triage).
        - resolveQueueShortcut(event, context):
          - Context: { activeView, activeTabId, modalOpen, drawerOpen, popoverOpen, pageRowIds,
            selectableRowIds, cursorId }.
          - `Escape`: always returns `{ type: 'close-overlays' }` (closes drawer, sheets, popovers,
            or blurs search input).
          - Early return `null` if ctrlKey / metaKey / altKey, or isEditableTarget(target), or
            modalOpen, or activeView !== 'queue', or activeTabId === 'overview'.
          - `/`: returns `{ type: 'focus-search' }`.
          - `j`: advances cursor in `pageRowIds` (starts at index 0 when cursorId is null or absent
            from current page; clamps at last item). Returns `{ type: 'move-cursor', mrId }` or null if empty.
          - `k`: moves cursor backward in `pageRowIds` (starts at index 0 if null; clamps at 0).
            Returns `{ type: 'move-cursor', mrId }` or null if empty.
          - `x`: toggles selection on `cursorId` if present in `selectableRowIds` (skips `review` lane).
            Returns `{ type: 'toggle-select', mrId }` or null.
          - `Enter`: opens PR drawer for `cursorId` when non-null. Returns `{ type: 'open-drawer', mrId }` or null.

    - name: reviewQueue (extended on top of SPEC-237 & SPEC-238)
      file: src/dashboard/modules/reviewQueue.js
      test: src/tests/units/dashboard/modules/reviewQueue.test.ts
      input: >
        "{ pendingFix, pendingApproval, parked?, activeJobs, projectAliases, nowMs, activeLane,
        authorFilter, dormantThresholdDays?, reviewSla?, sortBy?, slaBreachOnly?, searchQuery?,
        density?, page?, pageSize? }"
      output: >
        "{ activeLane, authorFilter, dormantThresholdDays, reviewSla, sortBy, slaBreachOnly,
        slaBreachCount, totalSlaBreachCount, searchQuery, density, page, pageSize, totalRows,
        totalPages, pageStart, pageEnd, pageRows, lanes, authors, rows, allRows, dormantIds,
        dormantConcentrations }"
      notes: >
        - Exports PAGE_SIZE_BY_DENSITY = { compact: 18, comfortable: 11 },
          QUEUE_DENSITIES = ['compact', 'comfortable'], DEFAULT_QUEUE_DENSITY = 'compact'.
        - Preserves rawTitle (or matches against both row.subject and raw title), mrNumber
          (accepting plain `4912` or prefixed `#4912` / `!4912`), and row.scope in case-insensitive
          search filtering (`matchesSearchQuery(row, query)`).
        - Applies `searchQuery` together with `authorFilter` on `visibleRows` so lane tab counts
          reflect active narrowing while `authors` still lists every author in `allRows`.
        - Keeps `rows` as the full filtered & sorted list for `activeLane` (100% backward-compatible
          with existing unit/acceptance tests and bulk actions).
        - Computes client-side pagination slice on `rows`:
          - `density`: normalized `'compact' | 'comfortable'` (default `'compact'`)
          - `pageSize`: explicit override or `PAGE_SIZE_BY_DENSITY[density]` (`18` / `11`)
          - `totalRows = rows.length`, `totalPages = Math.max(1, Math.ceil(totalRows / pageSize))`
          - `page`: clamped integer in `1..totalPages`
          - `pageStart = totalRows === 0 ? 0 : (page - 1) * pageSize + 1`
          - `pageEnd = Math.min(totalRows, page * pageSize)`
          - `pageRows = rows.slice(pageStart - 1, pageEnd)` (or `[]` when empty).
        - Reuses SPEC-237's `sortBy` (`'sla-urgency' | 'oldest' | 'newest'`) and `slaBreachOnly`
          without duplication.

    - name: headerCapacityBadge (extended)
      file: src/dashboard/modules/headerCapacityBadge.js
      test: src/tests/units/dashboard/modules/headerCapacityBadge.test.ts
      input: "HeaderCapacityViewModel + activeJobs[] + translator t"
      output: "capacity badge HTML (backward-compatible) + live AI Workers popover HTML"
      notes: >
        - Preserves `id="header-capacity-badge"`, `<span class="mono">running/max</span>`,
          `<span class="pill-hint">...</span>`, and `title` attributes so existing SPEC-186 and
          SPEC-230 acceptance tests stay 100% green; exposes interactive button/trigger attributes
          (`data-action="toggle-capacity"`, `aria-expanded`, `aria-controls="capacity-popover"`).
        - Adds pure `renderCapacityPopoverHtml(viewModel, activeJobs, t)` rendering live AI Workers
          capacity breakdown (running vs queued jobs, project, PR number, elapsed/status, idle state)
          with strictly AI-provider-agnostic wording.

  VIEWS:
    - name: reviewQueueView (refactored to 5-column high-density table + toolbar + pagination + floating bulk bar)
      file: src/dashboard/modules/reviewQueueView.js
      test: src/tests/units/dashboard/modules/reviewQueueView.test.ts
      notes: >
        - Exports both granular pure slot renderers (for focus-preserving surgical patching in
          index.html during background polling) and composed `renderReviewQueueHtml(model, t, options)`:
          1. `renderQueueTabsHtml(model, t)`: 5 lane tabs (preserving exact `.queue-tab` class count = 5)
             with updated actor hints (`par toi`, `par l'auteur`, `par l'IA`, `+ de {{days}} j`, `hors file`).
          2. `renderQueueContextHtml(model, t, options)`: single-line context subtitle explaining the
             active lane + dormant `nudge-all` action when in `dormant` lane.
          3. `renderQueueToolbarHtml(model, t)`: single toolbar line containing:
             - Instant search input (`id="queue-search-input"`, `data-action="queue-search"`, `/` hint)
             - Author `<select data-action="queue-author">` (`Tous` / `Everyone` + authors with counts)
             - SPEC-237 `Hors SLA` toggle pill (`data-action="toggle-sla-breach"`, `aria-pressed`, breach count)
             - SPEC-237 sort `<select data-action="queue-sort">` (`SLA (urgence)`, `Plus anciennes`, `Plus récentes`)
             - Density toggle (`Compact` / `Confort`, `data-action="queue-density"`, `aria-pressed`)
             - Manual thread sync button (`data-action="sync-threads"`).
          4. `renderQueueConcentrationBannersHtml(model, t)`: SPEC-238 dormant concentration banners.
          5. `renderQueueTableHtml(model, t, options)`: 5-column semantic `<table class="queue-table" data-density="compact|comfortable">` wrapped in `.queue-table-wrap`:
             - Col 1 (Selection): header page select-all checkbox (`data-action="toggle-select-page"`)
               and per-row checkbox (`data-action="toggle-select"`, omitted on `review` lane).
             - Col 2 (Grade): `A`–`E` or `—` badge (never `/10`).
             - Col 3 (PR Identity): clickable `data-action="select"` button (`#number`/`!number` + escaped
               subject), author avatar + label, explicit status reason, optional `scope` & `breaking` chips.
             - Col 4 (Threads & SLA): thread summary (`0/2`, `1/3`, `aucun fil`) + SPEC-237
               `renderSlaCompactIndicator(row.sla, t)` on active lanes (idle age on `dormant`/`parked`).
             - Col 5 (Row Actions): `? Expliquer` (`data-action="explain"`, `aria-busy="true"` when loading),
               primary actor gesture (`Approuver` / `Relancer` / `Annuler` / `Parquer` / `Réactiver` +
               secondary `Parquer`), and external platform link icon (`external-link`).
             - Renders `model.pageRows ?? model.rows`; applies `.queue-row`, `.is-selected` (drawer open),
               `.is-checked` (bulk checked), and `.is-cursor` (keyboard focus cursor).
          6. `renderQueuePaginationHtml(model, t)`: shows current slice & total (`1–18 / 96 PR` via
             `queue.pagination.range`), page counter, and previous/next buttons (`data-action="page-prev"`,
             `data-action="page-next"`, disabled at bounds).
          7. `renderQueueBulkBarHtml(model, t, options)`: floating bottom bar (`.queue-bulk-bar--floating`)
             shown when >= 1 rows in the active lane are selected, displaying exact count
             (`1 sélectionnée` / `3 sélectionnées`), lane-relevant bulk actions (`approve`: `bulk-park`;
             `fix`: `bulk-followup` + `bulk-park`; `dormant`: `bulk-nudge` + `bulk-park` +
             `open-close-selected`; `parked`: `bulk-unpark`), and `Annuler` (`data-action="clear-selection"`).

    - name: prDetailPanel (verified & refined for on-demand slide-over drawer)
      file: src/dashboard/modules/prDetailPanel.js
      test: src/tests/units/dashboard/modules/prDetailPanel.test.ts
      notes: >
        - Preserves `buildPrDetailModel()`, `renderPrDetailHtml()` (including `#pr-brief-slot` for
          SPEC-232 5-section AI brief + SPEC-237 `renderSlaDetailProgress()`), and `renderPanelTabsHtml()`
          (keeping `PR #30` / disabled-without-selection contract for existing unit tests).
        - Uses `panel.tab.pr` = `'Détail PR'` (FR) / `'PR detail'` (EN) when no PR is selected, and
          keeps `data-action="close-detail"` wired to close the slide-over drawer.

    - name: viewNavigation (test update for Reviews tab label)
      file: src/dashboard/modules/viewNavigation.js
      test: src/tests/units/dashboard/modules/viewNavigation.test.ts
      notes: >
        - `viewNavigation.js` already renders `t('shell.view.queue')` for the first view; renaming
          `shell.view.queue` to `'Reviews'` in EN and FR eliminates the ambiguous French label `File`.
        - Update `viewNavigation.test.ts` expectation from `File de review` to `Reviews`.

    - name: shellTranslations & i18n (provider-agnostic copy + Reviews tab + SPEC-239 keys)
      files:
        - src/dashboard/modules/shellTranslations.js
        - src/dashboard/modules/i18n.js
      tests:
        - src/tests/units/dashboard/modules/shellTranslations.test.ts
        - src/tests/units/dashboard/modules/healthPill.test.ts
        - src/tests/units/dashboard/modules/liveReviews.test.ts
      notes: >
        - Rename `shell.view.queue` to `'Reviews'` in both EN and FR.
        - Replace every hardcoded vendor name (`Claude`) in shell/dashboard UI labels, workers,
          budgets, lane hints, live banners, and health labels with AI-provider-agnostic wording
          (`AI` / `IA`, `AI provider` / `Fournisseur IA`, `AI budget` / `Budget IA`, `AI usage` /
          `Consommation IA`, `by AI` / `par l'IA`).
        - Update `queue.lane.parked.actor` to `'off queue'` (EN) / `'hors file'` (FR).
        - Add proper singular/plural bulk count (`1 sélectionnée` / `{{count}} sélectionnées`),
          `clearSelection` = `'Annuler'` (FR) / `'Clear'` (EN), toolbar/table/pagination/header/drawer/
          footer/text-size/capacity-popover keys with strict EN/FR parity.
        - Add assertion in `shellTranslations.test.ts` ensuring zero hardcoded `'Claude'` strings in
          `shellTranslations`, and update `healthPill.test.ts` + `liveReviews.test.ts` to match
          provider-agnostic labels.

    - name: dashboard shell wiring & styles (index.html + shell.css)
      files:
        - src/dashboard/index.html
        - src/dashboard/shell.css
      tests:
        - src/tests/units/dashboard/dashboardLayout.test.ts
      notes: >
        - Header (`index.html`): preserve project switcher, 4 views (`Reviews`, `Équipe`/`Team`,
          `Worktrees`, `Monitoring`), System Health & self-update pill, AI Workers capacity popover
          (`#capacity-popover` toggled via `data-action="toggle-capacity"`), Budget sheet trigger,
          Server Logs trigger, Settings modal trigger; add explicit Ember drawer trigger
          (`#open-ember-drawer-btn`, `data-action="open-ember"`), live `FR / EN` toggle
          (`#language-toggle-slot`, `data-action="toggle-language"`), and `a/A` text-size toggle
          (`#text-size-toggle-slot`, `data-action="cycle-text-size"`).
        - Full-width layout & on-demand right slide-over drawer (`index.html` + `shell.css`):
          - Keep `<aside class="card side-panel side-drawer" id="side-panel" ...>` closed by default
            (`drawerOpen = false`, `aria-hidden="true"`) with `<div id="side-drawer-overlay" ...>`,
            giving `.shell-content` 100% viewport width when closed.
          - Drawer header carries `#panel-tabs` + drawer close button (`data-action="close-drawer"`).
          - Clicking a PR row, pressing `Enter` on cursor row, or clicking `? Expliquer` opens the
            drawer on `Détail PR` (preserving full SPEC-232 5-section brief flow: row `aria-busy`,
            loading skeleton, 5 sections, `Creuser avec Ember`, `Copier`, `Régénérer`).
          - Clicking header `Ember` button or `Creuser avec Ember` opens the drawer on `Ember`.
        - Focus-preserving surgical polling in `#review-queue`:
          - Mount persistent sub-slots (`#queue-tabs-slot`, `#queue-context-slot`,
            `#queue-toolbar-slot` with persistent `#queue-search-input`, `#queue-concentration-slot`,
            `#queue-table-slot`, `#queue-pagination-slot`, `#queue-bulk-slot`) patched independently
            via `setHtmlIfChanged` so 5s/30s background polls never wipe search input focus, caret,
            or in-progress clicks.
        - State transitions & resets:
          - Switching project (`activateProjectTab` / `activateOverviewTab`): clears `selectedMrIds`,
            resets `queuePage = 1`, `queueSearch = ''`, `authorFilter = null`, `slaBreachOnly = false`,
            `selectedMrId = null`, `cursorMrId = null`, `drawerOpen = false`, `briefStates.clear()`.
          - Switching lane / typing search / changing author, sort, `Hors SLA`, or density: resets
            `queuePage = 1` and `cursorMrId = null`.
          - Switching views (`setActiveView`): keeps `window.scrollTo(0, 0)`.
          - Bulk actions: wire `bulk-followup` (posts `/api/mr-tracking/followup` for selected fix-lane
            PRs), `bulk-nudge` (calls `nudgeAuthors(selected)`), `toggle-select-page`, plus existing
            SPEC-238 `bulk-park`, `bulk-unpark`, `open-close-selected`, `clear-selection`.
          - Live `FR / EN` toggle: reads `readLanguage()` at boot, writes `writeLanguage()` + calls
            `changeLanguage()` on toggle, re-translating every mounted view, toolbar, drawer, popover,
            and footer live without reload.
          - `a/A` accessibility scaling: applies `data-text-size="normal|large|xlarge"` and root
            `font-size: 100% | 115% | 130%` on `<html>`; `shell.css` uses `rem` typography so scaling
            propagates cleanly without layout breaks.
          - Unified `keydown` listener delegating to `resolveQueueShortcut()` (`j/k/x/Enter///Escape`),
            preserving `closeMrSheet()`, `closeDevSheet()`, `closeEconomicsSheet()`, `closePopovers()`,
            plus `closeSideDrawer()` on `Escape`.
          - Compact status footer (`#config-info` + `#connection-mode` + `#session-metrics`): displays
            WebSocket status, active repo path, platform, configured AI provider & model, active
            review skills, and session metrics with provider-agnostic wording.
          - Zero horizontal overflow (`shell.css`): `overflow-x: clip` on `html`, `body.shell`,
            `.shell-main`, `.review-queue`, `.queue-table-wrap`; `table-layout: fixed` on `.queue-table`;
            row exit animation (`.queue-row.is-exiting`) uses opacity transition only (no `translateX`).

  WIRING:
    routes: []
    dependencies: []

  IMPLEMENTATION_ORDER:
    # === STEP 0: Outer-Loop SDD Acceptance Test (RED) ===
    1. src/tests/acceptance/highDensityQueueAndTriage.acceptance.test.ts — Outer-loop SDD acceptance test covering all 9 SPEC-239 scenarios (full-width default 120 PRs / page 1 = 18 rows, search narrowing + page reset, compact/confort density toggle, on-demand drawer + SPEC-232 5-section brief, floating bulk selection bar, keyboard triage j/k/x/Enter/Escape, search shortcut safety, zero horizontal overflow CSS/markup invariants, project switch isolation) plus header/footer/provider-agnostic/FR-EN/a-A shell invariants; stays RED until implementation finishes.

    # === SLICE 1 (Walking Skeleton): Preferences, Keyboard Triage & Pagination Model ===
    2. src/dashboard/modules/constants.js (+ unit test) — Add `STORAGE_KEY_LANGUAGE`, `STORAGE_KEY_TEXT_SIZE`, `STORAGE_KEY_QUEUE_DENSITY`.
    3. src/dashboard/modules/shellPreferences.js (+ unit test) — Pure persistence, normalization, cycling, and header toggle HTML for `FR / EN`, `a/A` (`100%/115%/130%`), and queue density (`compact`/`comfortable`).
    4. src/dashboard/modules/queueKeyboard.js (+ unit test) — Pure keyboard triage state machine (`j/k/x/Enter///Escape`) with `isEditableTarget()` focus safety guard.
    5. src/dashboard/modules/reviewQueue.js (+ unit test) — Add search filtering (PR number, title, scope), `density` (`18` compact / `11` comfortable), and client-side pagination (`page`, `pageSize`, `totalRows`, `totalPages`, `pageStart`, `pageEnd`, `pageRows`) cleanly atop SPEC-237 & SPEC-238.

    # === SLICE 2: Provider-Agnostic i18n, 5-Column High-Density Table & Workers Popover ===
    6. src/dashboard/modules/shellTranslations.js + src/dashboard/modules/i18n.js (+ unit tests: shellTranslations.test.ts, viewNavigation.test.ts, healthPill.test.ts, liveReviews.test.ts) — Rename queue tab to `Reviews`, purge hardcoded vendor names (`Claude`) from shell/dashboard copy, add all SPEC-239 EN & FR keys with strict parity.
    7. src/dashboard/modules/headerCapacityBadge.js (+ unit test) — Add live AI Workers popover renderer (`renderCapacityPopoverHtml`) while preserving backward-compatible badge HTML.
    8. src/dashboard/modules/reviewQueueView.js (+ unit test) — Refactor to 5-column high-density table (`checkbox`, `grade A–E`, `PR identity`, `threads & SLA`, `row actions`), single-line toolbar (search, author `<select>`, SPEC-237 `Hors SLA` & sort `<select>`, density toggle, sync), pagination controls (`1–18 / 96 PR`), floating bottom bulk bar (lane-appropriate bulk followup/nudge/park/unpark/close + `Annuler`), and granular pure slot renderers.
    9. src/dashboard/modules/prDetailPanel.js (+ unit test) — Verify `Détail PR` wording and drawer close integration with SPEC-232 brief slot & SPEC-237 SLA progress card.

    # === SLICE 3: Dashboard Shell HTML, Slide-Over Drawer, Focus-Preserving Polling & CSS ===
    10. src/dashboard/shell.css — Full-width default layout, on-demand right slide-over drawer (`.side-drawer`, closed by default), 5-column `compact`/`comfortable` table styles, single-line toolbar, pagination footer, floating bulk bar, `a/A` root `rem` scaling (`100%/115%/130%`), header utility pills, and `overflow-x: clip` + opacity-only row exit animation (zero horizontal scrollbar).
    11. src/dashboard/index.html (+ dashboardLayout.test.ts) — Wire header controls (`FR / EN`, `a/A`, `Ember` trigger, AI Workers `#capacity-popover`), on-demand right drawer (`drawerOpen = false` default), focus-preserving surgical slot patching inside `#review-queue`, search/author/sort/density/pagination/bulk actions (`bulk-followup`, `bulk-nudge`, `toggle-select-page`), project-switch full state reset, unified `queueKeyboard` listener, and provider-agnostic compact status footer.
    12. Run full `yarn verify` — All 9 SPEC-239 acceptance scenarios, `dashboardModulesCoverage.acceptance.test.ts` (1-to-1 unit tests for `shellPreferences.js` and `queueKeyboard.js`), SPEC-230/237/238 tests, typecheck, oxlint, and all unit tests GREEN.

  REFERENCE_FILES:
    - docs/specs/239-high-density-queue-and-triage.md — Authoritative SPEC-239 rules and scenarios
    - docs/plans/237-configurable-review-sla.plan.md — Predecessor SPEC-237 plan (`reviewSla.js`, `Hors SLA` toggle, `SLA (urgence)` sort)
    - src/dashboard/modules/reviewQueue.js — Queue model builder (5 lanes, dormant threshold, parked lane, SPEC-237 SLA & sort)
    - src/dashboard/modules/reviewQueueView.js — Humble queue renderer (tabs, context, concentration banners, rows, bulk bar)
    - src/dashboard/modules/prDetailPanel.js — PR detail drawer model & HTML (`#pr-brief-slot`, `renderPanelTabsHtml`)
    - src/dashboard/modules/prBrief.js — SPEC-232 5-section structured AI brief flow (`Creuser avec Ember`, `Copier`, `Régénérer`)
    - src/dashboard/modules/viewNavigation.js — Top-level 4-view navigation & `localStorage` persistence pattern
    - src/dashboard/modules/tabBar.js — Project switcher & `localStorage` persistence pattern
    - src/dashboard/modules/domPatch.js — `setHtmlIfChanged` surgical DOM patching helper
    - src/dashboard/modules/headerCapacityBadge.js — Header parallel capacity badge (SPEC-186/230)
    - src/dashboard/modules/healthPill.js — System health pill & popover
    - src/dashboard/modules/shellTranslations.js — EN & FR shell copy (parity enforced by `shellTranslations.test.ts`)
    - src/dashboard/modules/i18n.js — Core dashboard translation table & `t()`
    - src/dashboard/index.html — Dashboard shell markup & event/state wiring
    - src/dashboard/shell.css — Shell layout, table, side panel, and sheet styles
    - src/tests/acceptance/dashboardModulesCoverage.acceptance.test.ts — Mandatory 1-to-1 unit test guard for `src/dashboard/modules/*.js`
    - src/tests/acceptance/230-dashboard-review-queue-shell.acceptance.test.ts — Existing shell invariants to preserve
    - src/tests/units/dashboard/dashboardLayout.test.ts — Structural assertions on `src/dashboard/index.html`

ACCEPTANCE_TEST:
  file: src/tests/acceptance/highDensityQueueAndTriage.acceptance.test.ts
  note: "SDD outer loop — written first by implementer, RED during impl, GREEN at the end"
```

## Architectural Decisions & Anti-Overengineering Assessment

1. **Zero backend changes (strict YAGNI)**:
   - Every requirement of SPEC-239 (100+ PR high-density table, client-side pagination 18/11, search/author/sort/density toolbar, keyboard triage, on-demand slide-over drawer, floating bulk actions, live `FR / EN`, `a/A` scaling, AI-provider-agnostic labels, AI Workers popover, compact status footer) operates on data and endpoints already served by ReviewFlow (`GET /api/mr-tracking`, `POST /api/mr-tracking/{followup,nudge,park,unpark,close-dormant,brief}`, `GET /api/overview`, `GET /api/status`, `POST /api/settings/language`).
   - Introducing server-side pagination or a new bulk-followup backend route would violate YAGNI: 100–300 PRs per repository filter and slice in <1 ms in memory on the client, and bulk follow-up reuses `POST /api/mr-tracking/followup` directly.

2. **Only two new pure dashboard modules (`shellPreferences.js` and `queueKeyboard.js`), each with 1-to-1 unit tests**:
   - Browser-served inline scripts in `src/dashboard/index.html` are not unit-testable by Vitest.
   - Extracting `shellPreferences.js` (language, text-size `100%/115%/130%`, and density persistence + header toggle renderers) and `queueKeyboard.js` (`j/k/x/Enter///Escape` + `isEditableTarget` focus guard) makes all stateful UI rules 100% pure, deterministic, and verifiable by Vitest while keeping `index.html` as a Humble Object.
   - Both modules receive dedicated unit test files in `src/tests/units/dashboard/modules/` to satisfy `dashboardModulesCoverage.acceptance.test.ts`.
   - Everything else extends existing modules (`constants.js`, `reviewQueue.js`, `reviewQueueView.js`, `headerCapacityBadge.js`, `prDetailPanel.js`, `shellTranslations.js`, `i18n.js`).

3. **Focus-preserving surgical DOM patching for background polling**:
   - Replacing `#review-queue.innerHTML` wholesale during 5s/30s polling would destroy focus and caret position whenever a user types in `#queue-search-input` and an SLA minute ticks.
   - Solution: `reviewQueueView.js` exports both granular pure slot renderers (`renderQueueTabsHtml`, `renderQueueContextHtml`, `renderQueueToolbarHtml`, `renderQueueConcentrationBannersHtml`, `renderQueueTableHtml`, `renderQueuePaginationHtml`, `renderQueueBulkBarHtml`) and the composed `renderReviewQueueHtml()`.
   - Unit and acceptance tests call the single pure `renderReviewQueueHtml()`, while `index.html` mounts persistent sub-slots inside `#review-queue` (keeping the `<input id="queue-search-input">` DOM node mounted across polls and updating only changed slots via `setHtmlIfChanged()`).

4. **Preserving `model.rows` alongside `model.pageRows` in `reviewQueue.js`**:
   - Keeping `model.rows` as the complete filtered & sorted list for the active lane and exposing `model.pageRows` as the current page slice (`18` compact / `11` comfortable) guarantees 100% backward compatibility with all SPEC-230, SPEC-237, and SPEC-238 tests while giving `reviewQueueView.js` and pagination controls exact slice metadata (`page`, `pageSize`, `totalRows`, `totalPages`, `pageStart`, `pageEnd`).

5. **On-demand slide-over drawer preserving `dashboardLayout.test.ts` and SPEC-232**:
   - Retaining `<aside class="card side-panel side-drawer" id="side-panel">` with `#panel-tabs`, `#panel-pr`, `#pr-brief-slot`, `#ember-chat-panel`, and `#ember-context` preserves every existing DOM ID and `dashboardLayout.test.ts` assertion.
   - Defaulting `drawerOpen = false` (`aria-hidden="true"`, hidden off-screen via `transform: translateX(100%)` and `visibility: hidden`) gives the 5-column queue table 100% viewport width on initial load while opening smoothly on row click, `Enter`, `? Expliquer`, or header `Ember` click.

6. **Root `rem` scaling for `a/A` accessibility toggle (`100% / 115% / 130%`)**:
   - Setting `data-text-size="normal|large|xlarge"` and root `font-size: 100% | 115% | 130%` on `<html>` (with `body.shell` typography expressed in `rem`) scales the entire dashboard uniformly—table cells, toolbar, drawer, modals, and footer—without brittle per-component font overrides.

7. **Zero horizontal overflow guarantee**:
   - Enforced structurally in `shell.css`: `overflow-x: clip` on `html`, `body.shell`, `.shell-main`, `.review-queue`, and `.queue-table-wrap`; `table-layout: fixed; width: 100%` on `.queue-table`; text truncation via `overflow: hidden; text-overflow: ellipsis`; and opacity-only row exit animation (`.queue-row.is-exiting`) with zero horizontal `translateX`.

8. **AI-provider-agnostic wording across the shell**:
   - Replacing hardcoded `"Claude"` labels in `shellTranslations.js` and shell-facing `i18n.js` entries (`AI provider`, `by AI` / `par l'IA`, `AI budget` / `Budget IA`, `AI usage` / `Consommation IA`, `AI reviews` / `L'IA relit`) satisfies SPEC-239's multi-provider readiness rule while keeping runtime model/provider names dynamically rendered in the compact footer.

## Detailed Layer Breakdown

### Dashboard Presenters (`src/dashboard/modules/`)
- **`constants.js`**: adds `STORAGE_KEY_LANGUAGE`, `STORAGE_KEY_TEXT_SIZE`, `STORAGE_KEY_QUEUE_DENSITY`.
- **`shellPreferences.js`**: pure `localStorage` readers/writers, normalizers, cyclers, and header toggle HTML renderers for `FR / EN` language, `a/A` text scaling (`100%` / `115%` / `130%`), and `compact` / `comfortable` queue density.
- **`queueKeyboard.js`**: pure `isEditableTarget()` + `resolveQueueShortcut()` handling `j`, `k`, `x`, `Enter`, `/`, and `Escape` with strict input-focus isolation.
- **`reviewQueue.js`**: extends `buildReviewQueueModel()` with case-insensitive `searchQuery` matching (PR number, subject/raw title, scope), `density` (`compact` = 18 / `comfortable` = 11), and clamped pagination slice (`page`, `pageSize`, `totalRows`, `totalPages`, `pageStart`, `pageEnd`, `pageRows`) layered cleanly over SPEC-237 (`sla`, `slaBreachOnly`, `sortBy`) and SPEC-238 (`parked`, `dormantThresholdDays`, `dormantConcentrations`).
- **`headerCapacityBadge.js`**: keeps backward-compatible badge HTML and adds `renderCapacityPopoverHtml()` for the live AI Workers capacity popover.

### Dashboard Views & Translations (`src/dashboard/`)
- **`reviewQueueView.js`**:
  - 5-column semantic table (`checkbox`, `grade A–E`, `PR identity`, `threads & SLA`, `row actions`) with `data-density="compact|comfortable"`.
  - Single-line toolbar (instant search, author `<select>`, SPEC-237 `Hors SLA` pill & sort `<select>`, `Compact`/`Confort` toggle, sync button).
  - Pagination footer (`1–18 / 96 PR`, prev/next, page indicator).
  - Floating bottom bulk-action bar (`queue-bulk-bar--floating`) with exact singular/plural count (`3 sélectionnées`), lane-specific bulk actions (`bulk-followup`, `bulk-nudge`, `bulk-park`, `bulk-unpark`, `open-close-selected`), and `Annuler`.
  - Granular pure slot renderers exported alongside composed `renderReviewQueueHtml()`.
- **`prDetailPanel.js`** & **`prBrief.js`**: preserved intact inside the on-demand right slide-over drawer (`Détail PR` tab + `Ember` tab), retaining `? Expliquer` busy state, loading skeleton, 5-section structured brief, `Creuser avec Ember`, `Copier`, `Régénérer`, and SPEC-237 SLA progress card.
- **`shellTranslations.js`** & **`i18n.js`**: `shell.view.queue` = `'Reviews'` (EN & FR); AI-provider-agnostic labels; updated lane actor hints (`par toi`, `par l'auteur`, `par l'IA`, `+ de {{days}} j`, `hors file`); complete EN/FR key parity for all SPEC-239 controls.
- **`index.html`** & **`shell.css`**: full-width default shell, right slide-over drawer closed by default, header `FR / EN` + `a/A` + `Ember` + AI Workers popover, persistent compact status footer, surgical focus-preserving `#review-queue` sub-slots, full project-switch state reset, unified keyboard shortcut wiring, and `overflow-x: clip` layout stability.

## SPEC-237 & SPEC-238 Coexistence Notes

- **Builds cleanly on SPEC-237 (`docs/plans/237-configurable-review-sla.plan.md`)**:
  - Reuses SPEC-237's `reviewSla.js` (`renderSlaCompactIndicator` in Table Column 4 and `renderSlaDetailProgress` inside the `Détail PR` drawer) without duplicating any SLA computation or rendering.
  - Houses SPEC-237's `Hors SLA` toggle pill (`data-action="toggle-sla-breach"`) and sort selector (`data-action="queue-sort"`, default `SLA (urgence)`) directly inside SPEC-239's single-line `.queue-toolbar`.
  - Resets `queuePage = 1` whenever `Hors SLA` or `queue-sort` changes, and resets `slaBreachOnly = false` on project switch.
- **Builds cleanly on SPEC-238 (dormant PR parking policy + `dormantCloseModal.js`)**:
  - Preserves all 5 lanes (`approve`, `fix`, `review`, `dormant`, `parked`) and dynamic `dormantThresholdDays` in lane tabs and context subtitles.
  - Preserves `dormantConcentrations` banners in `dormant` lane, single-row `Parquer` / `Réactiver` actions, undo toast on park, `dormantCloseModal.js`, and `bulk-park` / `bulk-unpark` / `open-close-selected` inside the floating bulk-action bar.
- **Preserves SPEC-230, SPEC-232, and SPEC-234 contracts**:
  - `viewNavigation.js` keeps 4 views (`queue`, `team`, `worktrees`, `monitoring`) and resets scroll to top (`window.scrollTo(0, 0)`).
  - `dashboardLayout.test.ts` structural IDs (`#view-nav`, `#health-pill`, `#header-capacity-badge-slot`, `#toggle-logs-btn`, `#open-economics-sheet-btn`, `#open-settings-modal-btn`, `#side-panel`, `#panel-tabs`, `#panel-pr`, `#ember-chat-panel`, `#ember-context`) all remain intact.
  - `prBrief.js` 5-section brief flow remains untouched.

## Scenario Coverage Matrix

| # | Spec Scenario | Acceptance Test Verification | Unit Test Coverage |
|---|---|---|---|
| 1 | **full-width default layout**: project with 120 PRs → drawer closed by default, full-width 5-column table, 18 rows on page 1 (`1–18 / 120 PR`) | `buildReviewQueueModel` with 120 PRs yields `pageRows.length === 18`, `pageStart === 1`, `pageEnd === 18`, `totalRows === 120`; `renderReviewQueueHtml` shows `1–18 / 120 PR`; `index.html` defaults `drawerOpen = false` & `aria-hidden="true"` | `reviewQueue.test.ts`, `reviewQueueView.test.ts`, `dashboardLayout.test.ts` |
| 2 | **search narrowing**: 120 PRs, user types `auth` → only PRs matching number, title, or scope remain; pagination resets to page 1 | `buildReviewQueueModel({ searchQuery: 'auth', page: 1 })` narrows across number/title/scope and recalculates `totalRows`/`totalPages`; `index.html` search handler resets `queuePage = 1` | `reviewQueue.test.ts`, `reviewQueueView.test.ts` |
| 3 | **density toggle**: `Compact` → click toggle → `Confort` with roomier padding & page size 11 | `buildReviewQueueModel({ density: 'comfortable' })` yields `pageSize: 11`, `pageRows.length === 11`; `renderReviewQueueHtml` emits `data-density="comfortable"`; `shellPreferences` persists density | `reviewQueue.test.ts`, `reviewQueueView.test.ts`, `shellPreferences.test.ts` |
| 4 | **on-demand drawer**: drawer closed → click `? Expliquer` on PR #4912 → drawer opens on `Détail PR`, row button `aria-busy="true"`, 5-section brief renders with `Creuser avec Ember`, `Copier`, `Régénérer` | `renderReviewQueueHtml` emits busy explain button; `renderPrDetailHtml` + `renderBriefHtml` render all 5 sections + 3 footer actions; `index.html` sets `drawerOpen = true`, `panelTab = 'pr'` | `reviewQueueView.test.ts`, `prDetailPanel.test.ts`, `prBrief.test.ts`, `dashboardLayout.test.ts` |
| 5 | **bulk selection bar**: user checks 3 rows → floating bottom bar shows `3 sélectionnées` with lane-appropriate actions (`bulk-followup`, `bulk-nudge`, `bulk-park`, `bulk-unpark`) and `Annuler` | `renderReviewQueueHtml` with 3 `selectedIds` renders `.queue-bulk-bar--floating`, `3 sélectionnées`, lane-appropriate `data-action`, and `Annuler` (`clear-selection`) | `reviewQueueView.test.ts`, `shellTranslations.test.ts` |
| 6 | **keyboard triage**: queue focused, press `j`, `x`, `Enter`, `Escape` → cursor advances, row checked, PR drawer opens, drawer closes | `resolveQueueShortcut` returns `{ type: 'move-cursor' }`, `{ type: 'toggle-select' }`, `{ type: 'open-drawer' }`, `{ type: 'close-overlays' }` in sequence | `queueKeyboard.test.ts` |
| 7 | **search shortcut safety**: user types `j` inside search `<input>` → cursor does not move | `resolveQueueShortcut` with `target: { tagName: 'INPUT' }` returns `null` for `j`, `k`, `x`, `Enter`, `/` | `queueKeyboard.test.ts` |
| 8 | **no horizontal overflow on action**: approve row → animates out cleanly with zero horizontal scrollbar | `shell.css` asserts `overflow-x: clip` on viewport/table container, `table-layout: fixed`, and opacity-only `.queue-row.is-exiting` (no horizontal `translateX`) | `dashboardLayout.test.ts` (CSS/markup check) |
| 9 | **project switch isolation**: 2 rows selected on project A → switch to project B → selection cleared, page reset to 1, only project B PRs shown | `index.html` `activateProjectTab` clears `selectedMrIds`, resets `queuePage = 1`, `queueSearch = ''`, `authorFilter = null`, `slaBreachOnly = false`, `drawerOpen = false`; `buildReviewQueueModel` filters strictly by `projectAliases` | `reviewQueue.test.ts`, `dashboardLayout.test.ts` |
| 10 | **preserved shell & ergonomics**: `Reviews` tab, live `FR / EN` toggle, `a/A` (`100%/115%/130%`), AI-provider-agnostic wording, AI Workers popover, compact footer | `shellTranslations` has zero `'Claude'`, `shell.view.queue === 'Reviews'` (EN & FR); `shellPreferences` persists/cycles `FR/EN` & `a/A`; `headerCapacityBadge` renders workers popover; `index.html` preserves footer & header triggers | `shellPreferences.test.ts`, `shellTranslations.test.ts`, `viewNavigation.test.ts`, `headerCapacityBadge.test.ts`, `healthPill.test.ts`, `liveReviews.test.ts`, `dashboardLayout.test.ts` |

