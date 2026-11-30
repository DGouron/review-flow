# Implementation Plan — SPEC-237: Configure a per-project review SLA and highlight breaches in the queue

**Spec**: `docs/specs/237-configurable-review-sla.md`
**Status**: planned

```yaml
PLAN:
  scope: 237-configurable-review-sla
  is_new_module: false

  ENTITIES:
    - name: ReviewSla
      file: src/modules/tracking/entities/tracking/reviewSla.ts
      test: src/tests/units/modules/tracking/entities/tracking/reviewSla.test.ts
      notes: >
        Pure domain constants, types, validation, and SLA evaluation rules (mirrors dormantPolicy.ts —
        no value-object/schema/guard boilerplate per YAGNI):
        - Defaults & bounds: DEFAULT_REVIEW_SLA_HOURS = 24, MIN_REVIEW_SLA_HOURS = 4,
          MAX_REVIEW_SLA_HOURS = 120, DEFAULT_REVIEW_SLA_WARNING_PERCENT = 75,
          MIN_REVIEW_SLA_WARNING_PERCENT = 50, MAX_REVIEW_SLA_WARNING_PERCENT = 90,
          DEFAULT_REVIEW_SLA_CONFIG = { targetHours: 24, warningPercent: 75 }.
        - Exact French error constants:
          REVIEW_SLA_TARGET_HOURS_ERROR = 'Le délai SLA doit être compris entre 4 et 120 heures'
          REVIEW_SLA_WARNING_PERCENT_ERROR = "Le seuil d'alerte doit être compris entre 50 % et 90 %"
        - Types: ReviewSlaConfig ({ targetHours, warningPercent }), ReviewSlaState ('ok' | 'warn' | 'breach'),
          ReviewSlaStatus ({ state, elapsedMs, elapsedHours, overrunMs, overrunHours, ratio, percent,
          targetHours, warningPercent }), ProjectSlaSummary ({ activeCount, breachCount, targetHours,
          warningPercent }).
        - Validation helpers: isValidReviewSlaHours(), isValidReviewSlaWarningPercent(),
          validateReviewSlaHours(), validateReviewSlaWarningPercent(),
          parseReviewSlaHours(), parseReviewSlaWarningPercent().
        - Domain evaluation: lastActivityTimestampOf(), evaluateReviewSla() using exact integer-scaled
          boundary checks (elapsedMs * 100 < targetMs * warningPercent => 'ok';
          elapsedMs <= targetMs => 'warn'; elapsedMs > targetMs => 'breach'),
          and summarizeProjectSla() counting only non-parked, non-dormant open PRs in active states
          ('pending-review' | 'pending-fix' | 'pending-approval').

    - name: ProjectConfig (extended)
      file: src/config/projectConfig.ts
      test: src/tests/units/config/projectConfig.test.ts
      notes: >
        Add optional flat fields `reviewSlaHours?: number` and `reviewSlaWarningPercent?: number`
        to ProjectConfig (mirrors `dormantThresholdDays`, `maxDiffLines`, `maxConcurrentReviews`).
        Validate via parseReviewSlaHours() and parseReviewSlaWarningPercent() inside parseProjectConfig().
        Export getProjectReviewSla(localPath: string): ReviewSlaConfig returning project overrides
        merged with defaults { targetHours: 24, warningPercent: 75 } on missing/unreadable config.

  USECASES:
    - name: UpdateProjectConfigUseCase (extended)
      file: src/modules/cli-configuration/usecases/projectConfig/updateProjectConfig.usecase.ts
      test: src/tests/units/modules/cli-configuration/usecases/projectConfig/updateProjectConfig.usecase.test.ts
      type: command
      input: "UpdateProjectConfigInput (patch gains reviewSlaHours?: number | null, reviewSlaWarningPercent?: number | null)"
      output: "UpdateProjectConfigResult"
      notes: >
        Add 'reviewSlaHours' and 'reviewSlaWarningPercent' to EDITABLE_PROJECT_CONFIG_KEYS and
        ProjectConfigPatch. Validate non-null values with validateReviewSlaHours() and
        validateReviewSlaWarningPercent(), returning status: 'invalid' with the exact French error
        messages on out-of-range, non-integer, or non-numeric values. Sending null removes the key
        from persisted config (reverting to default 24h / 75%). Strict per-project isolation is
        preserved because each call reads/writes only input.path's .claude/reviews/config.json.

    - name: GetProjectSlaSummaryUseCase
      file: src/modules/tracking/usecases/tracking/getProjectSlaSummary.usecase.ts
      test: src/tests/units/modules/tracking/usecases/tracking/getProjectSlaSummary.usecase.test.ts
      type: query
      input: "{ projectPath: string }"
      output: "ProjectSlaSummary ({ activeCount, breachCount, targetHours, warningPercent })"
      notes: >
        Dependencies: reviewRequestTrackingGateway, getReviewSla (projectPath => ReviewSlaConfig),
        getDormantThresholdDays (projectPath => DormantThresholdDays), now?: () => Date.
        Reads active MRs for projectPath via reviewRequestTrackingGateway.getActiveMrs(projectPath),
        resolves that project's isolated SLA config and dormant threshold, and delegates to
        summarizeProjectSla(). Guarantees dormant (> dormantThresholdDays) and parked (parkedAt !== null)
        PRs are never included in activeCount or breachCount, and projects are never mixed.

  GATEWAYS:
    - name: ProjectConfigFileSystemGateway (unchanged)
      contract: src/modules/cli-configuration/entities/projectConfig/projectConfig.gateway.ts
      implementation: src/modules/cli-configuration/interface-adapters/gateways/projectConfig.fileSystem.gateway.ts
      stub: src/tests/stubs/projectConfig.stub.ts
      methods: [read, write]
      notes: >
        No implementation changes required: flat optional fields on ProjectConfig serialize and
        parse automatically via parseProjectConfig().

    - name: FileSystemReviewRequestTrackingGateway (unchanged)
      contract: src/modules/tracking/entities/tracking/reviewRequestTracking.gateway.ts
      implementation: src/modules/tracking/interface-adapters/gateways/fileSystem/reviewRequestTracking.fileSystem.ts
      stub: src/tests/stubs/reviewRequestTracking.stub.ts
      methods: [getActiveMrs]
      notes: >
        No implementation changes required: already normalizes `parkedAt ?? null` (SPEC-238) and
        returns non-merged/non-closed MRs with activity timestamps.

  CONTROLLERS:
    - name: projectConfigRoutes (extended)
      file: src/modules/cli-configuration/interface-adapters/controllers/http/projectConfig.routes.ts
      test: src/tests/units/modules/cli-configuration/interface-adapters/controllers/http/projectConfig.routes.test.ts
      dependencies:
        - updateProjectConfig: UpdateProjectConfigUseCase
      notes: >
        Add `reviewSlaHours` and `reviewSlaWarningPercent` to patchBodySchema and extractPatch().
        Parse integer/numeric strings cleanly and forward invalid/out-of-range values to
        UpdateProjectConfigUseCase so HTTP 400 returns the exact French error messages.

    - name: mrTrackingRoutes (extended)
      file: src/modules/tracking/interface-adapters/controllers/http/mrTracking.routes.ts
      test: src/tests/units/modules/tracking/interface-adapters/controllers/http/mrTracking.routes.test.ts
      dependencies:
        - "add optional getReviewSla?: (projectPath: string) => ReviewSlaConfig"
      notes: >
        Include `reviewSla: getReviewSla?.(validation.path) ?? DEFAULT_REVIEW_SLA_CONFIG`
        in GET /api/mr-tracking response alongside existing `dormantThresholdDays` and `parked`.

    - name: repositoriesRoutes (extended)
      file: src/modules/cli-configuration/interface-adapters/controllers/http/repositories.routes.ts
      test: src/tests/units/modules/cli-configuration/interface-adapters/controllers/http/repositories.routes.test.ts
      dependencies:
        - "add optional getProjectSlaSummary?: (localPath: string) => ProjectSlaSummary"
      notes: >
        When `getProjectSlaSummary` is provided, include `slaSummary` ({ activeCount, breachCount,
        targetHours, warningPercent }) on each projected repository in GET/POST/DELETE/PATCH
        /api/repositories responses. Keeping the option optional preserves 100% backward
        compatibility with existing unit tests asserting exact 5-field repository projection.

  PRESENTERS:
    - name: reviewSla (dashboard pure SLA helper & humble renderers — new module)
      file: src/dashboard/modules/reviewSla.js
      test: src/tests/units/dashboard/modules/reviewSla.test.ts
      input: "{ lastActivityAt, nowMs, targetHours, warningPercent } | ReviewSlaStatus"
      output: "ReviewSlaStatus | formatted duration string | compact & detail HTML strings"
      notes: >
        Single dashboard-side source of truth for SLA evaluation, duration formatting, and HTML
        rendering (mandatory 1-to-1 unit test enforced by dashboardModulesCoverage.acceptance.test.ts):
        - Constants matching server domain entity (24h default, 4..120h; 75% default, 50..90%;
          exact French validation error messages).
        - evaluateRowSla({ lastActivityAt, nowMs, targetHours, warningPercent }) -> ReviewSlaStatus.
        - formatSlaDuration(ms) -> '10h', '20h', '35m', '0m'; formatSlaOverrun(overrunMs) -> '+6h', '+16h', '+20m' (minimum '+1m' for strict breaches < 1m).
        - compareBySlaUrgency(left, right) -> breaches first by longest overrunMs desc, then warn/ok by highest ratio desc.
        - renderSlaCompactIndicator(sla, t) -> status icon (check-circle / alert-triangle / alert-circle),
          elapsed or overrun label ('+6h'), and compact progress bar (clamped 0..100%).
        - renderSlaDetailProgress(sla, t) -> full SLA progress card for PR detail drawer showing
          elapsed vs target (e.g., '30h / 24h · +6h hors SLA' or '20h / 24h (83%)'), status badge,
          and progress bar with warning threshold marker.

    - name: reviewQueue (dashboard queue model builder — extended)
      file: src/dashboard/modules/reviewQueue.js
      test: src/tests/units/dashboard/modules/reviewQueue.test.ts
      input: >
        "{ pendingFix, pendingApproval, parked?, activeJobs, projectAliases, nowMs, activeLane,
        authorFilter, dormantThresholdDays?, reviewSla?, sortBy?, slaBreachOnly? }"
      output: >
        "{ activeLane, authorFilter, dormantThresholdDays, reviewSla, sortBy, slaBreachOnly,
        slaBreachCount, totalSlaBreachCount, lanes, authors, rows, allRows, dormantIds,
        dormantConcentrations }"
      notes: >
        - Exports QUEUE_SORT_OPTIONS = ['sla-urgency', 'oldest', 'newest'] and
          DEFAULT_QUEUE_SORT = 'sla-urgency'.
        - Attaches `sla: ReviewSlaStatus | null` to every row: computed via evaluateRowSla() for
          active lanes ('approve' | 'fix' | 'review'), and strictly `null` for 'dormant' and 'parked'.
          For an untracked active job in 'review', falls back to `job.startedAt` when lastActivity is null.
        - Computes `slaBreachCount` from visible active rows (lanes approve/fix/review, respecting
          authorFilter) and `totalSlaBreachCount` from all active rows (excluding dormant & parked).
        - Applies `slaBreachOnly` filter to `rows` (retaining only rows with `row.sla?.state === 'breach'`).
        - Sorts active lanes using `sortBy` (default `'sla-urgency'` via compareBySlaUrgency;
          `'oldest'` by elapsedMs desc; `'newest'` by elapsedMs asc). Preserves backward compatibility
          with existing oldest-first tests because larger elapsed wait time always yields higher SLA
          urgency within the same project.

  VIEWS:
    - name: reviewQueueView (extended)
      file: src/dashboard/modules/reviewQueueView.js
      test: src/tests/units/dashboard/modules/reviewQueueView.test.ts
      notes: >
        - Adds queue controls bar (inside queue header/context area, NOT using `.queue-tab` class):
          1. One-click `Hors SLA` toggle pill (`data-action="toggle-sla-breach"`, `aria-pressed`,
             showing `model.slaBreachCount`).
          2. Sort `<select data-action="queue-sort">` with `SLA (urgence)` (default), `Plus anciennes`,
             and `Plus récentes`.
        - Renders compact SLA indicator (`renderSlaCompactIndicator(row.sla, t)`) on every active row
          (`row.sla !== null`), omitted for dormant and parked rows.

    - name: prDetailPanel (extended)
      file: src/dashboard/modules/prDetailPanel.js
      test: src/tests/units/dashboard/modules/prDetailPanel.test.ts
      notes: >
        - Propagates `sla: row.sla ?? null` into buildPrDetailModel() (tolerates legacy rows without `sla`).
        - Renders full SLA progress block via `renderSlaDetailProgress(model.sla, t)` inside
          renderPrDetailHtml() when `model.sla !== null`.

    - name: settingsModal (extended)
      file: src/dashboard/modules/settingsModal.js
      test: src/tests/units/dashboard/modules/settingsModal.test.ts
      notes: >
        - Add `reviewSlaHours` and `reviewSlaWarningPercent` to EDITABLE_KEYS, SettingsModalConfigInput,
          SettingsModalViewModel, buildSettingsViewModel() (defaults `'24'` and `'75'`), and
          renderSettingsModalHtml() (number inputs with min/max attributes and fallback defaults so
          existing callers omitting SLA fields keep working).
        - Export `validateReviewSlaHours(value)` and `validateReviewSlaWarningPercent(value)` returning
          the exact spec French error strings.

    - name: tabBar (project switcher — extended)
      file: src/dashboard/modules/tabBar.js
      test: src/tests/units/dashboard/modules/tabBar.test.ts
      notes: >
        - Extend optional `slaSummary?: { activeCount: number; breachCount: number }` on
          TabBarRepositoryInput and TabBarTabViewModel.
        - In renderTabBarHtml(), when a project tab carries `slaSummary`, render total active count
          and active hors-SLA count next to the project name (highlighted danger pill when
          breachCount > 0, muted when 0). Overview tab and repositories without `slaSummary` remain
          unchanged.

    - name: shellTranslations, i18n, shell.css, index.html (dashboard wiring)
      files:
        - src/dashboard/modules/shellTranslations.js
        - src/dashboard/modules/i18n.js
        - src/dashboard/shell.css
        - src/dashboard/index.html
      notes: >
        - Add EN + FR translations for SLA indicator labels, overrun/target wording, `Hors SLA` pill,
          sort selector options (`SLA (urgence)` / `SLA (urgency)`), PR detail SLA section, project
          switcher hors-SLA badge, and Settings modal SLA fields + hints.
        - Add state in `index.html`: `currentData.reviewSla = { targetHours: 24, warningPercent: 75 }`,
          `queueSort = 'sla-urgency'`, `slaBreachOnly = false`.
        - Read `data.reviewSla` in `fetchMrTracking()`; pass `reviewSla`, `sortBy: queueSort`,
          `slaBreachOnly` into `buildReviewQueueModel()`.
        - Wire `data-action="toggle-sla-breach"` in `handleShellAction()` and `data-action="queue-sort"`
          for `HTMLSelectElement` in the delegated `change` listener. Reset `slaBreachOnly = false`
          in `activateProjectTab()`.
        - Wire `validateReviewSlaHours` / `validateReviewSlaWarningPercent` and requestBody fields in
          `bindSettingsModalForm()`; on successful PATCH, immediately update `currentData.reviewSla`,
          call `renderReviewQueue()`, and refresh `fetchAvailableRepositories()` + `renderDashboardTabs()`
          so both the active queue and project switcher recalculate live.
        - Refresh `fetchAvailableRepositories()` + `renderDashboardTabs()` when opening the project
          switcher or after park/unpark actions so switcher counts stay accurate.
        - Style SLA states (`ok` / `warn` / `breach`), progress bar, `Hors SLA` pill, sort select,
          detail drawer progress bar, and switcher count badges in `src/dashboard/shell.css`.

  WIRING:
    routes:
      - Pass `getReviewSla: (projectPath) => getProjectReviewSla(projectPath)` to `mrTrackingRoutes`
        in `src/main/routes.ts`.
      - Pass `getProjectSlaSummary: (localPath) => getProjectSlaSummary.execute({ projectPath: localPath })`
        to `repositoriesRoutes` in `src/main/routes.ts`.
    dependencies:
      - Instantiate `getProjectSlaSummary = new GetProjectSlaSummaryUseCase({ reviewRequestTrackingGateway: deps.reviewRequestTrackingGateway, getReviewSla: getProjectReviewSla, getDormantThresholdDays: getProjectDormantThresholdDays })`
        in `src/main/routes.ts`.

  IMPLEMENTATION_ORDER:
    # === STEP 0: Outer-Loop SDD Acceptance Test (RED) ===
    1. src/tests/acceptance/configurableReviewSla.acceptance.test.ts — Outer-loop SDD acceptance test covering all 9 spec scenarios (default SLA, warn 75%, breach +6h, dormant/parked excluded, Hors SLA filter toggle, urgency sort, live per-project isolation A vs B, invalid SLA target, invalid warning threshold); stays RED until implementation finishes.

    # === SLICE 1 (Walking Skeleton): Domain Entity + Config + Validation + API Contract ===
    2. src/modules/tracking/entities/tracking/reviewSla.ts (+ unit test) — Domain constants, French error messages, validation, evaluateReviewSla(), summarizeProjectSla().
    3. src/config/projectConfig.ts (+ unit test) — Add `reviewSlaHours` & `reviewSlaWarningPercent` parsing + `getProjectReviewSla()`.
    4. src/modules/cli-configuration/usecases/projectConfig/updateProjectConfig.usecase.ts (+ unit test) — Whitelist & validate SLA fields with exact French error messages.
    5. src/modules/cli-configuration/interface-adapters/controllers/http/projectConfig.routes.ts (+ unit test) — Accept & forward `reviewSlaHours` & `reviewSlaWarningPercent` in PATCH /api/project-config.
    6. src/modules/tracking/usecases/tracking/getProjectSlaSummary.usecase.ts (+ unit test) — Per-project isolated activeCount & breachCount query use case.
    7. src/modules/tracking/interface-adapters/controllers/http/mrTracking.routes.ts (+ unit test) — Expose `reviewSla` in GET /api/mr-tracking.
    8. src/modules/cli-configuration/interface-adapters/controllers/http/repositories.routes.ts (+ unit test) — Expose optional `slaSummary` per repository in GET /api/repositories.

    # === SLICE 2: Dashboard SLA Model, Views, Settings & Switcher ===
    9. src/dashboard/modules/reviewSla.js (+ unit test) — Pure dashboard SLA calculation, duration/overrun formatting, urgency comparator, compact & detail HTML renderers (satisfies dashboardModulesCoverage).
    10. src/dashboard/modules/reviewQueue.js (+ unit test) — Attach `sla` on active rows (`null` on dormant/parked), add `slaBreachCount`, `slaBreachOnly` filter, and `sla-urgency` default sort.
    11. src/dashboard/modules/reviewQueueView.js (+ unit test) — Render `Hors SLA` toggle pill, sort selector (`SLA (urgence)`), and compact SLA indicator on active rows.
    12. src/dashboard/modules/prDetailPanel.js (+ unit test) — Render full SLA progress bar against project target in detail drawer.
    13. src/dashboard/modules/settingsModal.js (+ unit test) — Add SLA target hours & warning threshold % fields + client validation with exact French errors.
    14. src/dashboard/modules/tabBar.js (+ unit test) — Render each project's active hors-SLA count next to its total count in the project switcher.
    15. src/dashboard/modules/shellTranslations.js + src/dashboard/modules/i18n.js — Add EN & FR translations for all SLA UI copy.

    # === SLICE 3: Composition Root & Dashboard Shell Wiring ===
    16. src/main/routes.ts — Wire `getProjectReviewSla` into `mrTrackingRoutes` and `GetProjectSlaSummaryUseCase` into `repositoriesRoutes`.
    17. src/dashboard/index.html + src/dashboard/shell.css — Wire live SLA state, `Hors SLA` toggle, sort selector change handler, Settings modal live recalculation + switcher refresh, and CSS styles.
    18. Run full `yarn verify` — All 9 acceptance scenarios, `dashboardModulesCoverage.acceptance.test.ts`, typecheck, oxlint, and all unit tests GREEN.

  REFERENCE_FILES:
    - src/modules/tracking/entities/tracking/dormantPolicy.ts — Sibling SPEC-238 pure domain policy pattern (constants, validation, French error messages)
    - src/config/projectConfig.ts — ProjectConfig parsing, optional field validation, and per-project getter helpers
    - src/modules/cli-configuration/usecases/projectConfig/updateProjectConfig.usecase.ts — Whitelisted PATCH validation and merge pattern
    - src/modules/cli-configuration/interface-adapters/controllers/http/projectConfig.routes.ts — PATCH body parsing and HTTP 400 error propagation
    - src/modules/tracking/interface-adapters/controllers/http/mrTracking.routes.ts — Per-project tracking payload & optional config getter DI
    - src/modules/cli-configuration/interface-adapters/controllers/http/repositories.routes.ts — Repository projection & backward-compatible test assertions
    - src/dashboard/modules/reviewQueue.js — Queue lane classification (`approve`, `fix`, `review`, `dormant`, `parked`) and sorting
    - src/dashboard/modules/reviewQueueView.js — Queue header, filter chips, row meta rendering
    - src/dashboard/modules/settingsModal.js — Project settings form viewmodel, HTML, and client-side validators
    - src/dashboard/modules/prDetailPanel.js — PR detail drawer model & HTML rendering
    - src/dashboard/modules/tabBar.js — Project switcher tab model & HTML rendering
    - src/tests/acceptance/dashboardModulesCoverage.acceptance.test.ts — 1-to-1 unit test requirement for every src/dashboard/modules/*.js file
    - src/main/routes.ts — Composition root wiring for mrTrackingRoutes and repositoriesRoutes

ACCEPTANCE_TEST:
  file: src/tests/acceptance/configurableReviewSla.acceptance.test.ts
  note: "SDD outer loop — written first by implementer, RED during impl, GREEN at the end"
```

## Architectural Decisions & Anti-Overengineering Assessment

1. **Flat config fields on `ProjectConfig` (`reviewSlaHours` + `reviewSlaWarningPercent`) instead of a nested object**:
   - Matches `dormantThresholdDays`, `maxDiffLines`, `maxConcurrentReviews`, and `qualityThreshold`.
   - Allows partial `PATCH /api/project-config` updates (changing target hours never overwrites warning threshold and vice versa).
   - Zero special serialization needed in `ProjectConfigFileSystemGateway`, and 1-to-1 field mapping with `settingsModal.js` `FormData`.
   - Resolved into a clean `ReviewSlaConfig` (`{ targetHours, warningPercent }`) via `getProjectReviewSla(localPath)` for consumers and `GET /api/mr-tracking`.

2. **Single pure domain module `reviewSla.ts` (YAGNI — no schema/guard/valueObject split)**:
   - Mirrors `dormantPolicy.ts` (SPEC-238): two bounded integers (`4..120` hours, `50..90` %) plus pure SLA evaluation and project aggregation do not justify 4 separate files.
   - Boundary comparisons use integer-scaled milliseconds (`elapsedMs * 100 < targetMs * warningPercent` for `ok`, `elapsedMs <= targetMs` for `warn`, `elapsedMs > targetMs` for `breach`) to eliminate floating-point rounding drift at exact boundaries (75%, 100%).

3. **Dedicated `GetProjectSlaSummaryUseCase` query use case**:
   - Keeps per-project active/hors-SLA aggregation out of `src/main/routes.ts` and `repositories.routes.ts` (controllers and composition root remain free of business logic).
   - Injects `getProjectSlaSummary` as an **optional** callback into `repositoriesRoutes` so existing `repositories.routes.test.ts` assertions remain 100% green while production wiring and new tests expose `slaSummary` per repository.

4. **Dedicated pure dashboard module `src/dashboard/modules/reviewSla.js` (+ 1-to-1 unit test)**:
   - Browser-served ESM modules in `src/dashboard/modules/` cannot import TypeScript files from `src/modules/`.
   - Extracting SLA evaluation, duration/overrun formatting (`+6h`, `20h`, `35m`, minimum `+1m` for strict breaches under 1 hour), urgency sorting comparator, compact row indicator HTML, and detail drawer progress HTML into `reviewSla.js` keeps `reviewQueue.js` (300 lines), `reviewQueueView.js` (245 lines), and `prDetailPanel.js` (174 lines) clean and DRY.
   - Paired with `src/tests/units/dashboard/modules/reviewSla.test.ts` to satisfy `dashboardModulesCoverage.acceptance.test.ts`.

5. **Wall-clock hours formatting consistent with SLA targets**:
   - Because SLA targets are always configured in wall-clock hours (`4h`–`120h`), elapsed and overrun durations format in hours (`10h`, `20h`, `+6h`, `+16h`) — and minutes (`35m`, `+15m`, floor `+1m` for breaches < 1m) when under 1 hour — so reviewers can compare elapsed vs target at a glance.

6. **Backward compatibility with existing unit tests**:
   - `reviewQueueView.js`: the `Hors SLA` pill MUST NOT use class `queue-tab` (`reviewQueueView.test.ts` asserts exactly 5 `.queue-tab` elements) and default indicator strings avoid matching `/\/10/`.
   - `prDetailPanel.js`: `buildPrDetailModel()` treats `row.sla` as optional (`row.sla ?? null`) so existing unit tests constructing minimal row stubs stay green.
   - `settingsModal.js`: `renderSettingsModalHtml()` falls back to default `'24'` / `'75'` when `viewModel.reviewSlaHours` / `viewModel.reviewSlaWarningPercent` are omitted.
   - `reviewQueue.js`: making `sla-urgency` the default sort order preserves the existing `lists the oldest activity first in the approval lane` test because within a single project, longer elapsed wait time strictly implies higher SLA urgency.

## Detailed Layer Breakdown

### Domain Layer (`src/modules/tracking/entities/tracking/reviewSla.ts` + `src/config/projectConfig.ts`)
- **Constants**:
  - `DEFAULT_REVIEW_SLA_HOURS = 24`, `MIN_REVIEW_SLA_HOURS = 4`, `MAX_REVIEW_SLA_HOURS = 120`
  - `DEFAULT_REVIEW_SLA_WARNING_PERCENT = 75`, `MIN_REVIEW_SLA_WARNING_PERCENT = 50`, `MAX_REVIEW_SLA_WARNING_PERCENT = 90`
  - `DEFAULT_REVIEW_SLA_CONFIG = { targetHours: 24, warningPercent: 75 }`
  - `REVIEW_SLA_TARGET_HOURS_ERROR = 'Le délai SLA doit être compris entre 4 et 120 heures'`
  - `REVIEW_SLA_WARNING_PERCENT_ERROR = "Le seuil d'alerte doit être compris entre 50 % et 90 %"`
- **Evaluation rules**:
  - `lastActivityTimestampOf(mr)` picks the latest valid ISO timestamp among `createdAt`, `lastPushAt`, `lastReviewAt`, `approvedAt`.
  - `evaluateReviewSla({ lastActivityAt, nowMs, targetHours, warningPercent })`:
    - `elapsedMs = lastActivityAt === null ? 0 : Math.max(0, nowMs - Date.parse(lastActivityAt))`
    - `targetMs = targetHours * 3_600_000`
    - `state`: `'breach'` if `elapsedMs > targetMs`, `'warn'` if `elapsedMs * 100 >= targetMs * warningPercent`, else `'ok'`
    - `overrunMs = state === 'breach' ? elapsedMs - targetMs : 0`
    - `ratio = elapsedMs / targetMs`, `percent = Math.round(ratio * 100)`
  - `summarizeProjectSla({ mrs, nowMs, sla, dormantThresholdDays })`:
    - Keeps only MRs where `state` is `'pending-review' | 'pending-fix' | 'pending-approval'`, `parkedAt === null`, and `idleDays <= dormantThresholdDays`.
    - Returns `{ activeCount, breachCount, targetHours: sla.targetHours, warningPercent: sla.warningPercent }`.

### Application Layer (`UpdateProjectConfigUseCase` + `GetProjectSlaSummaryUseCase`)
- `UpdateProjectConfigUseCase`: validates `reviewSlaHours` and `reviewSlaWarningPercent` (integer within bounds, or `null` to reset to default), returning `{ status: 'invalid', reason }` with the exact French messages.
- `GetProjectSlaSummaryUseCase`: loads active MRs for a single `projectPath`, resolves that project's SLA and dormant threshold independently, and returns `ProjectSlaSummary`.

### Interface Adapters (Controllers)
- `PATCH /api/project-config` (`projectConfig.routes.ts`): parses `reviewSlaHours` and `reviewSlaWarningPercent` from body and delegates validation/persistence to `UpdateProjectConfigUseCase`.
- `GET /api/mr-tracking` (`mrTracking.routes.ts`): adds `reviewSla: { targetHours, warningPercent }` to payload.
- `GET /api/repositories` (`repositories.routes.ts`): when `getProjectSlaSummary` is wired, adds `slaSummary: { activeCount, breachCount, targetHours, warningPercent }` per repository.

### Dashboard Views & Shell (`src/dashboard/`)
- `reviewSla.js`: pure evaluation, formatting, urgency sort comparator, compact row indicator, and full PR detail progress card.
- `reviewQueue.js`: attaches `sla` to `approve` / `fix` / `review` rows (`null` on `dormant` / `parked`), computes `slaBreachCount` & `totalSlaBreachCount`, filters by `slaBreachOnly`, and defaults `sortBy` to `'sla-urgency'`.
- `reviewQueueView.js`: renders one-click `Hors SLA` toggle pill with breach count, sort `<select>` with `SLA (urgence)` default, and compact SLA indicator per active row.
- `prDetailPanel.js`: displays full SLA progress card against project target for active rows.
- `settingsModal.js`: exposes `reviewSlaHours` (`4`–`120`) and `reviewSlaWarningPercent` (`50`–`90`) inputs with matching client-side French validation.
- `tabBar.js`: displays each project's active hors-SLA count next to its total active count in the project switcher without mixing queues.
- `index.html`: wires `currentData.reviewSla`, `queueSort`, `slaBreachOnly`, delegated `change` handling for `HTMLSelectElement` (`queue-sort`), live recalculation on Settings save, and switcher refresh on Settings save / park / unpark / switcher open.

## SPEC-238 Coexistence Notes

- **Dormant threshold synchronization**: `GetProjectSlaSummaryUseCase` reads `getProjectDormantThresholdDays(projectPath)` (introduced by SPEC-238) so server-side switcher counts use the exact same dormant boundary as `reviewQueue.js` (`idleDays > dormantThresholdDays`).
- **Parked PR isolation**: SPEC-238 stores `parkedAt: string | null` on `TrackedMr`, separates `parked[]` in `GET /api/mr-tracking`, and routes parked items to `lane: 'parked'` in `reviewQueue.js`. SPEC-237 enforces `sla: null` on both `dormant` and `parked` lanes and filters `mr.parkedAt === null` in `summarizeProjectSla()`, guaranteeing parked PRs never trigger breaches or inflate active counts.
- **No conflicting edits**: SPEC-237 does not alter `TrackedMr`, `dormantPolicy.ts`, `dormantPolicy.routes.ts`, `dormantCloseModal.js`, `parkMergeRequests.usecase.ts`, `unparkMergeRequests.usecase.ts`, or `reviewRequestTracking.fileSystem.ts`. Shared touchpoints (`projectConfig.ts`, `updateProjectConfig.usecase.ts`, `projectConfig.routes.ts`, `mrTracking.routes.ts`, `reviewQueue.js`, `reviewQueueView.js`, `settingsModal.js`, `prDetailPanel.js`, `shellTranslations.js`, `index.html`) extend cleanly alongside SPEC-238 fields.

## Scenario Coverage Matrix

| # | Spec Scenario | Acceptance Test Verification | Unit Test Coverage |
|---|---|---|---|
| 1 | **default SLA**: project without custom SLA, PR idle 10h → target 24h, `ok`, 0 hors SLA | `GET /api/mr-tracking` returns default `{ targetHours: 24, warningPercent: 75 }`; `buildReviewQueueModel` yields `state: 'ok'`, `slaBreachCount: 0` | `reviewSla.test.ts` (entity & dashboard), `projectConfig.test.ts`, `reviewQueue.test.ts` |
| 2 | **warning threshold**: SLA 24h, warning 75%, PR idle 20h → `warn` (83%), not counted as breach | `buildReviewQueueModel` yields `state: 'warn'`, `percent: 83`, `slaBreachCount: 0` | `reviewSla.test.ts` (including exact 75% and 100% boundaries) |
| 3 | **breach with overrun**: SLA 24h, PR idle 30h in `approve` → `breach`, displays `+6h`, breach count = 1 | `buildReviewQueueModel` + `renderReviewQueueHtml` + `renderPrDetailHtml` show `breach`, `+6h`, breach count `1` | `reviewSla.test.ts`, `reviewQueue.test.ts`, `reviewQueueView.test.ts`, `prDetailPanel.test.ts` |
| 4 | **dormant excluded from breach**: SLA 24h, 1 PR idle 30h in `approve`, 10 PRs idle 45d in `dormant` (+ parked PRs) → active breach count = 1 | Both `GetProjectSlaSummaryUseCase` / `GET /api/repositories` and `buildReviewQueueModel` report `breachCount: 1` (dormant & parked `sla: null`) | `reviewSla.test.ts`, `getProjectSlaSummary.usecase.test.ts`, `reviewQueue.test.ts` |
| 5 | **hors-SLA filter toggle**: 2 ok + 1 breached in `approve`, toggle `Hors SLA` on → only the 1 breached PR shown | `buildReviewQueueModel({ slaBreachOnly: true })` returns only the breached PR; `renderReviewQueueHtml` renders toggle pill with `aria-pressed="true"` | `reviewQueue.test.ts`, `reviewQueueView.test.ts` |
| 6 | **urgency sort**: PR A idle 40h, PR B idle 12h, PR C idle 28h (SLA 24h) → order A, C, B | Default sort (`sla-urgency`) orders `[A, C, B]`; `renderReviewQueueHtml` renders `SLA (urgence)` selected by default | `reviewSla.test.ts`, `reviewQueue.test.ts`, `reviewQueueView.test.ts` |
| 7 | **live settings impact & isolation**: SLA changed 48h → 24h on Project A; PR idle 30h on A & B → A breach count increases by 1; B stays 0 at 48h | `PATCH /api/project-config` on Project A updates only A; `GET /api/repositories` + `renderTabBarHtml` show A breach count = 1 and B breach count = 0 | `updateProjectConfig.usecase.test.ts`, `getProjectSlaSummary.usecase.test.ts`, `repositories.routes.test.ts`, `tabBar.test.ts` |
| 8 | **invalid SLA target**: set to 2h or 200h → rejected with `Le délai SLA doit être compris entre 4 et 120 heures` | Both `PATCH /api/project-config` (HTTP 400) and `validateReviewSlaHours` return exact French error | `reviewSla.test.ts`, `updateProjectConfig.usecase.test.ts`, `projectConfig.routes.test.ts`, `settingsModal.test.ts` |
| 9 | **invalid warning threshold**: set to 20% or 95% → rejected with `Le seuil d'alerte doit être compris entre 50 % et 90 %` | Both `PATCH /api/project-config` (HTTP 400) and `validateReviewSlaWarningPercent` return exact French error | `reviewSla.test.ts`, `updateProjectConfig.usecase.test.ts`, `projectConfig.routes.test.ts`, `settingsModal.test.ts` |
