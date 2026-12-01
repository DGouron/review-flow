# Implementation Plan — SPEC-240: Replace individual team scorecards with actionable, blameless team intelligence

**Spec**: `docs/specs/240-actionable-team-intelligence.md`
**Status**: planned

```yaml
PLAN:
  scope: 240-actionable-team-intelligence
  is_new_module: false

  ENTITIES:
    - name: TeamIntelligence (domain types, constants & conventional scope extractor)
      file: src/modules/statistics-insights/entities/teamIntelligence/teamIntelligence.ts
      test: src/tests/units/modules/statistics-insights/entities/teamIntelligence/teamIntelligence.test.ts
      factory: src/tests/factories/teamIntelligence.factory.ts
      notes: >
        Pure domain types and constants for blameless team intelligence (zero /10 scores,
        zero gamified nicknames, zero competitive rankings):
        - Constants: TEAM_INTELLIGENCE_WINDOW_DAYS = 30, MIN_COMPLETED_PRS_FOR_CYCLE_TIME = 3,
          MIN_SCOPE_REVIEWS_FOR_BUS_FACTOR = 5, BUS_FACTOR_COVERAGE_PERCENT = 80,
          REVIEW_LOAD_WINDOW_DAYS = 7, OVERLOAD_MEDIAN_MULTIPLIER = 2, OVERLOAD_MIN_REVIEWS = 6,
          OVERSIZED_PR_SUGGESTED_BUDGET = 600, DEFAULT_SLA_TARGET_HOURS = 24.
        - Types: CycleTimePhaseKey ('firstReviewWait' | 'fixRounds' | 'finalApprovalWait'),
          CycleTimePhase, CycleTimeBreakdown, DefectPatternTrend ('rising' | 'stable' | 'falling'),
          PreventiveAction (discriminated union: 'snippet' | 'config-budget'), DefectPattern,
          KnowledgeSilo, ReviewerLoadEntry, ReviewLoadSummary, ContributorSupportProfile,
          TeamIntelligence.
        - Pure helper: extractScopeFromTitle(title: string): string | null (matches conventional
          commit `type(scope): subject`, aligned with reviewQueue.js parseConventionalTitle).

    - name: CycleTimeBreakdown (pure domain calculator)
      file: src/modules/statistics-insights/entities/teamIntelligence/cycleTimeBreakdown.ts
      test: src/tests/units/modules/statistics-insights/entities/teamIntelligence/cycleTimeBreakdown.test.ts
      notes: >
        Pure deterministic rolling 30-day cycle-time breakdown from TrackedMr[]:
        - Filters completed PRs (approvedAt !== null || mergedAt !== null) whose completion
          timestamp falls within [now - 30d, now].
        - When completedCount < 3, returns hasEnoughData: false, phases: [], primaryBottleneck: null.
        - Splits each completed PR into 3 non-negative phases:
          1. firstReviewWait: createdAt -> earliest review timestamp (or lastReviewAt)
          2. fixRounds: earliest review timestamp -> lastReviewAt
          3. finalApprovalWait: lastReviewAt -> (approvedAt ?? mergedAt)
        - Computes rounded averages in hours, sharePercent per phase, totalAverageHours,
          primaryBottleneck (longest phase; tie-break: firstReviewWait -> fixRounds ->
          finalApprovalWait), and exceedsSla (totalAverageHours > slaTargetHours).

    - name: DefectPatterns (pure domain aggregator & preventive action generator)
      file: src/modules/statistics-insights/entities/teamIntelligence/defectPatterns.ts
      test: src/tests/units/modules/statistics-insights/entities/teamIntelligence/defectPatterns.test.ts
      notes: >
        Pure rolling 30-day blocking defect pattern aggregator from ReviewStats[] + TrackedMr[]:
        - Links reviews in the rolling 30-day window to TrackedMr by mrNumber to resolve
          affectedScopes (via extractScopeFromTitle) and extra fix rounds (totalFollowups).
        - Aggregates blocking findings by BugCategory (security, logic, performance, typeSafety,
          style, dependencies) plus the dedicated 'oversized-pr' pattern (detected when blocking
          reviews exceed 600 changed lines or TrackedMr.sizeBlock !== null).
        - Computes occurrences, sharePercent of total blocking findings, trend ('rising' | 'stable' |
          'falling' comparing last 15d vs prior 15d), affectedScopes, averageExtraFixRounds,
          and applied flag (from persisted appliedPatternIds or currentMaxDiffLines <= 600 for
          oversized-pr).
        - Attaches tailored PreventiveAction:
          - 'oversized-pr' -> type: 'config-budget', suggestedMaxDiffLines: 600
          - category patterns -> type: 'snippet', kind: 'checklist' | 'audit-rule' | 'lint-rule' |
            'workshop', safe repo-relative targetRelativePath (.claude/rules/ or .github/ or
            docs/workshops/), and generated Markdown snippet parameterized with affectedScopes.
        - Ranks patterns by occurrences descending (deterministic tie-break by id).

    - name: KnowledgeSilos & ReviewLoad (pure domain calculator)
      file: src/modules/statistics-insights/entities/teamIntelligence/knowledgeSilos.ts
      test: src/tests/units/modules/statistics-insights/entities/teamIntelligence/knowledgeSilos.test.ts
      notes: >
        Pure bus-factor, 7-day review-load, and blameless contributor profile calculators:
        - computeReviewLoad(reviews, mrs, now): counts reviews per reviewer (assignedBy /
          mr.assignment.username) over last 7 days, computes teamMedian, sharePercent, and
          isOverloaded (reviewsLast7Days >= 6 && (teamMedian === 0 || reviewsLast7Days >= 2 * teamMedian)).
        - computeKnowledgeSilos({ reviews, mrs, pairings, reviewLoad, now }): for each active scope
          with >= 5 reviews in last 30 days, calculates busFactor = minimum distinct reviewers
          covering >= 80% of reviews (exact integer check: cumulative * 100 >= total * 80).
          Flags busFactor === 1 scopes as silos with primaryReviewer, primarySharePercent,
          suggestedCoReviewer (another active reviewer preferring lowest 7-day load),
          pairedCoReviewer (from persisted pairings[scope] ?? null), and hasActivePairing.
        - buildContributorProfiles({ reviews, mrs, reviewLoad, silos, now }): returns every active
          contributor sorted alphabetically (never ranked by score), with activeDomains (30d scopes),
          reviewsLast7Days, isOverloaded, primarySiloScope, and suggestedCoReviewerScope.

    - name: TeamIntelligenceState (persistence schema, guard & gateway contract)
      file: src/modules/statistics-insights/entities/teamIntelligence/teamIntelligenceState.ts
      schema: src/modules/statistics-insights/entities/teamIntelligence/teamIntelligenceState.schema.ts
      guard: src/modules/statistics-insights/entities/teamIntelligence/teamIntelligenceState.guard.ts
      gateway_contract: src/modules/statistics-insights/entities/teamIntelligence/teamIntelligenceState.gateway.ts
      test: src/tests/units/modules/statistics-insights/entities/teamIntelligence/teamIntelligenceState.guard.test.ts
      notes: >
        Persisted per-project state in .claude/reviews/team-intelligence.json:
        { coReviewerPairings: Record<string, string>, appliedPatternIds: string[], updatedAt: string }.
        Guard built with createGuard() from @/shared/foundation/guard.base.js.
        Also defines PreventiveActionFileGateway contract in
        src/modules/statistics-insights/entities/teamIntelligence/preventiveActionFile.gateway.ts
        for confined repository snippet writes (never touching CODEOWNERS).

  USECASES:
    - name: GetTeamIntelligenceUseCase
      file: src/modules/statistics-insights/usecases/teamIntelligence/getTeamIntelligence.usecase.ts
      test: src/tests/units/modules/statistics-insights/usecases/teamIntelligence/getTeamIntelligence.usecase.test.ts
      type: query
      input: "{ projectPath: string }"
      output: "TeamIntelligence"
      notes: >
        Dependencies: statsGateway, trackingGateway, stateGateway,
        getReviewSla: (projectPath: string) => { targetHours: number; warningPercent: number },
        getMaxDiffLines: (projectPath: string) => number | null, now?: () => Date.
        Reads strictly input.projectPath (1 repo = 1 project) and orchestrates
        computeCycleTimeBreakdown, computeDefectPatterns, computeReviewLoad,
        computeKnowledgeSilos, and buildContributorProfiles.

    - name: ToggleCoReviewerPairingUseCase
      file: src/modules/statistics-insights/usecases/teamIntelligence/toggleCoReviewerPairing.usecase.ts
      test: src/tests/units/modules/statistics-insights/usecases/teamIntelligence/toggleCoReviewerPairing.usecase.test.ts
      type: command
      input: "{ projectPath: string; scope: string; coReviewer: string | null }"
      output: "{ ok: true; state: TeamIntelligenceState } | { ok: false; reason: string }"
      notes: >
        Dependencies: stateGateway, now?: () => Date.
        Validates non-empty trimmed scope (and trimmed coReviewer when non-null).
        Persists or clears coReviewerPairings[scope] for input.projectPath only.

    - name: ApplyPreventiveActionUseCase
      file: src/modules/statistics-insights/usecases/teamIntelligence/applyPreventiveAction.usecase.ts
      test: src/tests/units/modules/statistics-insights/usecases/teamIntelligence/applyPreventiveAction.usecase.test.ts
      type: command
      input: >
        "{ projectPath: string; patternId: string; actionType: 'config-budget'; maxDiffLines: number } |
        { projectPath: string; patternId: string; actionType: 'snippet'; targetRelativePath: string; content: string }"
      output: >
        "{ ok: true; patternId: string; appliedPath?: string; maxDiffLines?: number; state: TeamIntelligenceState } |
        { ok: false; reason: string }"
      notes: >
        Dependencies: stateGateway, preventiveActionFileGateway,
        updateProjectMaxDiffLines: (projectPath: string, maxDiffLines: number) =>
          { ok: true; maxDiffLines: number } | { ok: false; reason: string }, now?: () => Date.
        - 'config-budget': validates positive integer maxDiffLines, delegates to
          updateProjectMaxDiffLines (wired to UpdateProjectConfigUseCase in routes.ts),
          records patternId in appliedPatternIds, saves state.
        - 'snippet': validates non-empty content & safe relative path (explicitly rejecting '..'
          and any CODEOWNERS target), delegates to preventiveActionFileGateway.writeSnippet(),
          records patternId in appliedPatternIds, saves state.

  GATEWAYS:
    - name: FileSystemTeamIntelligenceStateGateway
      contract: src/modules/statistics-insights/entities/teamIntelligence/teamIntelligenceState.gateway.ts
      implementation: src/modules/statistics-insights/interface-adapters/gateways/fileSystem/teamIntelligenceState.fileSystem.gateway.ts
      stub: src/tests/stubs/teamIntelligenceState.stub.ts
      test: src/tests/units/modules/statistics-insights/interface-adapters/gateways/fileSystem/teamIntelligenceState.fileSystem.gateway.test.ts
      methods: [load, save]
      notes: >
        Reads/writes <projectPath>/.claude/reviews/team-intelligence.json; parses via
        teamIntelligenceStateGuard.safeParse() and falls back to empty state on missing/corrupt JSON.

    - name: FileSystemPreventiveActionFileGateway
      contract: src/modules/statistics-insights/entities/teamIntelligence/preventiveActionFile.gateway.ts
      implementation: src/modules/statistics-insights/interface-adapters/gateways/fileSystem/preventiveActionFile.fileSystem.gateway.ts
      stub: src/tests/stubs/preventiveActionFile.stub.ts
      test: src/tests/units/modules/statistics-insights/interface-adapters/gateways/fileSystem/preventiveActionFile.fileSystem.gateway.test.ts
      methods: [writeSnippet]
      notes: >
        Writes user-confirmed Markdown/rule snippets strictly within projectPath under whitelisted
        relative prefixes (.claude/rules/, .claude/reviews/, .github/, docs/workshops/).
        Explicitly rejects absolute paths, '..' traversal, and CODEOWNERS files (per Out of Scope).
        Creates parent directories as needed without running any git commit.

  CONTROLLERS:
    - name: teamIntelligenceRoutes
      file: src/modules/statistics-insights/interface-adapters/controllers/http/teamIntelligence.routes.ts
      test: src/tests/units/modules/statistics-insights/interface-adapters/controllers/http/teamIntelligence.routes.test.ts
      dependencies:
        - getTeamIntelligence: GetTeamIntelligenceUseCase
        - toggleCoReviewerPairing: ToggleCoReviewerPairingUseCase
        - applyPreventiveAction: ApplyPreventiveActionUseCase
        - logger: Logger
      notes: >
        Fastify HTTP controller exposing 3 strictly project-scoped endpoints:
        1. GET /api/team-intelligence?path=<projectPath>
           Validates absolute path without '..' (400 on error), returns TeamIntelligence JSON.
        2. PUT /api/team-intelligence/pairings
           Zod-validated body { path, scope, coReviewer: string | null }, returns
           { success: true, pairings } (400 on validation error).
        3. POST /api/team-intelligence/actions/apply
           Zod-validated discriminated body ('config-budget' | 'snippet'), returns
           { success: true, patternId, appliedPath?, maxDiffLines?, appliedPatternIds }
           (400/422 on invalid input or write failure).
        Leaves existing GET /api/insights and POST /api/insights/generate untouched for zero regression.

  PRESENTERS:
    - name: teamIntelligence (new dashboard module — 1-to-1 unit test required)
      file: src/dashboard/modules/teamIntelligence.js
      test: src/tests/units/dashboard/modules/teamIntelligence.test.ts
      input: "TeamIntelligence payload (or legacy insights fallback) + queueRows[] + nowMs + { activeTab? }"
      output: "TeamViewModel | Markdown action plan string | preventive action modal HTML string"
      notes: >
        Pure dashboard presenter & Markdown exporter (satisfies dashboardModulesCoverage.acceptance.test.ts):
        - TEAM_TABS = ['flow', 'support'], DEFAULT_TEAM_TAB = 'flow'.
        - buildTeamViewModel(data, queueRows, nowMs, options = {}):
          - Normalizes activeTab ('flow' default | 'support').
          - Combines server TeamIntelligence with live queueRows[] to compute:
            - dormantCount (count of rows in 'dormant' lane) and slaBreachCount (count of active
              rows with row.sla?.state === 'breach').
            - Per-contributor blameless cards (members[]) sorted alphabetically with activeDomains,
              reviewsLast7Days, isOverloaded, waiting: { fix, approve, slaBreach, dormant },
              firstLane, and deterministic factual supportSuggestion (Piste d'entraide).
          - Gracefully accepts legacy { developers, team } payloads (used by SPEC-238 acceptance
            test) without ever exposing /10 scores, numeric levels, or gamified nicknames.
        - buildTeamActionPlanMarkdown(model, t): builds a shareable Markdown action plan containing
          cycle-time bottleneck vs SLA, ranked blocking defect patterns with preventive actions,
          bus-factor-1 knowledge silos & pairing status, 7-day overload alerts, and dormant hygiene.
        - renderPreventiveActionModalHtml(pattern, t): renders confirmation modal with escaped
          Markdown snippet preview, Copier button, and Appliquer au dépôt confirmation button.

  VIEWS:
    - name: teamView (refactored to blameless 2-tab team intelligence view)
      file: src/dashboard/modules/teamView.js
      test: src/tests/units/dashboard/modules/teamView.test.ts
      notes: >
        Re-exports buildTeamViewModel from ./teamIntelligence.js so existing imports remain stable.
        renderTeamViewHtml(model, t):
        - Renders accessible WAI-ARIA tablist:
          - `Flux & Blocages` (`data-action="switch-team-tab" data-team-tab="flow"`, active by default)
          - `Entraide & Charge` (`data-action="switch-team-tab" data-team-tab="support"`)
          - Action button: `Exporter le plan d'action` (`data-action="export-action-plan"`).
        - Renders BOTH accessible tabpanels (`#team-panel-flow` visible by default; `#team-panel-support`
          with `hidden` attribute when `activeTab === 'flow'`, visible when `activeTab === 'support'`).
          Keeping `#team-panel-support` in the DOM with `hidden` preserves WAI-ARIA tab switching
          AND keeps SPEC-238's `data-action="filter-member" data-author="thomas" data-lane="dormant"`
          assertion green while keeping `Flux & Blocages` active by default.
        - `Flux & Blocages` tab contents:
          1. Cycle-time bottleneck card (3-phase bar, SLA target, `Goulot n°1` + % share,
             `data-action="jump-sla-breach"` button; OR exact French empty state when < 3 PRs).
          2. Concise dormant backlog-hygiene callout (when dormantCount > 0) linking directly to
             `Dormantes` (`data-action="jump-dormant-lane"`).
          3. Ranked recurring blocking defect patterns (title, count, share %, trend, clickable
             scope badges `data-action="jump-scope" data-scope="..."`, delivery impact, and
             `data-action="open-pattern-modal"` / `data-action="apply-budget-pattern"` or `Appliqué`).
          4. Knowledge silos (`Bus factor 1`, primary reviewer & share, `Associer @<coReviewer>`
             toggle `data-action="toggle-co-reviewer"`, or `Co-reviewer actif`) + 7-day review-load
             horizontal bar chart with team median and `surchargé` flag.
        - `Entraide & Charge` tab contents:
          - Blameless contributor cards (active domains, 7-day load + `surchargé` if overloaded,
            4 clickable queue counters: `corrections`, `prêtes`, `hors SLA`, `dormantes` with zero
            nested buttons, and one factual `Piste d'entraide`).
        - Strictly ZERO `/10` individual scores, ZERO level rings/meters, ZERO gamified nicknames
          or archetypes, ZERO `open-developer` scorecard links, and ZERO competitive rankings.

    - name: teamTab (refactored to remove /10 scores and gamified nicknames)
      file: src/dashboard/modules/teamTab.js
      test: src/tests/units/dashboard/modules/teamTab.test.ts
      notes: >
        Purges all /10 level rings, /10 team health strip averages, gamified developer nicknames
        (`title.*`, `aiDeveloper.title`), and `openDevSheet` scorecard triggers.
        Delegates renderTeamTab() to blameless buildTeamViewModel() + renderTeamViewHtml(), and
        points fetchAndRenderTeamTab() to GET /api/team-intelligence. Preserves module & test file
        names to keep dashboardModulesCoverage.acceptance.test.ts green.

    - name: shellTranslations (extended with EN & FR SPEC-240 keys)
      file: src/dashboard/modules/shellTranslations.js
      test: src/tests/units/dashboard/modules/shellTranslations.test.ts
      notes: >
        Add complete EN & FR parity for all `teamIntel.*` keys (tabs, cycle-time phases,
        exact insufficient-history message `Pas assez de pull requests terminées sur les 30 derniers
        jours pour analyser le cycle`, `Goulot n°1`, defect pattern titles & preventive action
        labels including `Générer checklist PR + règle d’audit`, `Appliquer au dépôt`,
        `Fixer le seuil projet à {{lines}} lignes`, `Bus factor {{count}}`, `Associer @{{reviewer}}`,
        `Co-reviewer actif`, `surchargé`, `Exporter le plan d'action`, `Piste d'entraide`,
        `corrections`/`prêtes`/`hors SLA`/`dormantes`, dormant hygiene callout).
        Keep every label free of `//` prefixes and 6+ char ALL CAPS (enforced by shellTranslations.test.ts).

    - name: dashboard shell wiring & styles (index.html + shell.css)
      files:
        - src/dashboard/index.html
        - src/dashboard/shell.css
      test: src/tests/units/dashboard/dashboardLayout.test.ts
      notes: >
        - `index.html`:
          - Keep `#view-team`, `#team-tab-content`, `#open-stats-sheet-btn`, `#dev-sheet`, and
            `closeDevSheet()` intact (preserves 100% of dashboardLayout.test.ts).
          - Add `#pattern-action-modal-overlay` + `#pattern-action-modal` (closed on Escape & click).
          - Track `activeTeamTab = 'flow'` (reset to `'flow'` on project switch) and
            `currentTeamIntelligence = null`.
          - Fetch `GET /api/team-intelligence?path=${encodeURIComponent(currentProjectPath)}` for
            the `Équipe` view (replaces `/api/insights` fetch in `Équipe`).
          - Wire `handleShellAction` cases: `switch-team-tab`, `jump-sla-breach`,
            `jump-dormant-lane`, `jump-scope`, `filter-member-sla`, `open-pattern-modal`,
            `copy-pattern-snippet`, `confirm-apply-pattern`, `close-pattern-modal`,
            `apply-budget-pattern`, `toggle-co-reviewer`, `export-action-plan` (clipboard + `.md`
            download), while keeping `filter-member` intact.
        - `shell.css`:
          - Styles for `.team-tabs`, `.cycle-time-card`, `.cycle-phase-bar`, `.bottleneck-badge`,
            `.team-dormant-callout`, `.defect-pattern-card`, `.pattern-applied-badge`, `.silo-card`,
            `.silo-paired-badge`, `.review-load-chart`, `.overload-pill`, `.contributor-card`,
            `.support-suggestion`, and `.pattern-modal`.

  WIRING:
    routes:
      - "Register teamIntelligenceRoutes in src/main/routes.ts with GetTeamIntelligenceUseCase, ToggleCoReviewerPairingUseCase, ApplyPreventiveActionUseCase, and deps.logger"
    dependencies:
      - "Instantiate FileSystemTeamIntelligenceStateGateway and FileSystemPreventiveActionFileGateway in src/main/routes.ts"
      - "Wire getReviewSla via getProjectReviewSla(projectPath) (SPEC-237) or fallback { targetHours: 24, warningPercent: 75 }"
      - "Wire getMaxDiffLines via loadProjectConfig(projectPath)?.maxDiffLines ?? null"
      - "Wire updateProjectMaxDiffLines via existing updateProjectConfig.execute({ path, patch: { maxDiffLines } })"

  IMPLEMENTATION_ORDER:
    # === STEP 0: Outer-Loop SDD Acceptance Test (RED) ===
    1. src/tests/acceptance/240-actionable-team-intelligence.acceptance.test.ts — Outer-loop SDD acceptance test covering all 10 SPEC-240 scenarios (blameless default view, insufficient history <3 PRs, bottleneck identification 18h/14h/9h -> 44% Goulot n°1, pattern scope jump, pattern preventive action modal & apply, budget quick-apply 600 lines, knowledge silo Bus factor 1 detection, co-reviewer pairing toggle -> Co-reviewer actif, review-load overload flag 19 vs median 6 -> surchargé, Markdown action plan export) plus per-project isolation, dormant hygiene callout, and Entraide & Charge contributor cards. Stays RED until implementation completes.

    # === SLICE 1 (Walking Skeleton): Domain Core, State Persistence, Cycle-Time Breakdown & 2-Tab Blameless View ===
    2. src/modules/statistics-insights/entities/teamIntelligence/teamIntelligence.ts (+ test + src/tests/factories/teamIntelligence.factory.ts) — Core types, constants, and extractScopeFromTitle().
    3. src/modules/statistics-insights/entities/teamIntelligence/cycleTimeBreakdown.ts (+ test) — Rolling 30-day 3-phase cycle-time breakdown, SLA target comparison, Goulot n°1 detection, and <3 PR empty-state gating.
    4. src/modules/statistics-insights/entities/teamIntelligence/teamIntelligenceState.ts + .schema.ts + .guard.ts + .gateway.ts + preventiveActionFile.gateway.ts (+ guard test + stubs: teamIntelligenceState.stub.ts, preventiveActionFile.stub.ts) — Persistence contract, Zod guard via createGuard(), and confined snippet-write gateway contract.
    5. src/modules/statistics-insights/interface-adapters/gateways/fileSystem/teamIntelligenceState.fileSystem.gateway.ts (+ test) — Filesystem persistence in .claude/reviews/team-intelligence.json.

    # === SLICE 2: Recurring Blocking Defect Patterns & Preventive Actions ===
    6. src/modules/statistics-insights/entities/teamIntelligence/defectPatterns.ts (+ test) — 30-day blocking pattern aggregation, trend, affected scopes, delivery impact, snippet generation, and oversized-PR 600-line budget pattern.
    7. src/modules/statistics-insights/interface-adapters/gateways/fileSystem/preventiveActionFile.fileSystem.gateway.ts (+ test) — Confined repository snippet writer (blocks traversal & CODEOWNERS, zero git commit).
    8. src/modules/statistics-insights/usecases/teamIntelligence/applyPreventiveAction.usecase.ts (+ test) — Applies config-budget (maxDiffLines) or confirmed snippet and marks pattern applied.

    # === SLICE 3: Knowledge Silos (Bus Factor), 7-Day Review Load & Co-Reviewer Pairing ===
    9. src/modules/statistics-insights/entities/teamIntelligence/knowledgeSilos.ts (+ test) — 7-day review-load + overload detection (surchargé), 80% bus factor calculation (>=5 reviews), silo detection, co-reviewer suggestion, and alphabetical contributor support profiles.
    10. src/modules/statistics-insights/usecases/teamIntelligence/toggleCoReviewerPairing.usecase.ts (+ test) — Persists/clears per-scope co-reviewer pairing.
    11. src/modules/statistics-insights/usecases/teamIntelligence/getTeamIntelligence.usecase.ts (+ test) — Project-scoped query orchestrating all team intelligence calculators.
    12. src/modules/statistics-insights/interface-adapters/controllers/http/teamIntelligence.routes.ts (+ test) — GET /api/team-intelligence, PUT /api/team-intelligence/pairings, POST /api/team-intelligence/actions/apply.

    # === SLICE 4: Dashboard Presenters, Blameless Views, Translations & Existing Test Updates ===
    13. src/dashboard/modules/shellTranslations.js (+ shellTranslations.test.ts) — Add all EN/FR teamIntel.* keys with strict parity and zero // or ALL-CAPS labels.
    14. src/dashboard/modules/teamIntelligence.js (+ test) — Pure buildTeamViewModel() (with SPEC-238 legacy fallback & Piste d'entraide), buildTeamActionPlanMarkdown(), and renderPreventiveActionModalHtml().
    15. src/dashboard/modules/teamView.js (+ updated teamView.test.ts) — Refactored humble 2-tab blameless renderer (Flux & Blocages default + Entraide & Charge, zero /10 or nicknames, preserves filter-member dormant jump).
    16. src/dashboard/modules/teamTab.js (+ updated teamTab.test.ts) — Purges /10 level rings & nicknames, delegates to blameless team intelligence view.
    17. Update src/tests/acceptance/231-dashboard-team-and-worktree-views.acceptance.test.ts — Update superseded SPEC-231 assertions (open-developer scorecard link & old Ember team-analysis notice) to align with SPEC-240 while keeping worktree & blameless assertions intact.

    # === SLICE 5: Shell Wiring, Styles & Composition Root ===
    18. src/dashboard/shell.css + src/dashboard/index.html (+ dashboardLayout.test.ts verification) — Wire /api/team-intelligence fetch, 2-tab state (reset on project switch), pattern confirmation modal, scope/SLA/dormant queue jumps, co-reviewer toggle, budget quick-apply, and Markdown action plan export.
    19. src/main/routes.ts — Composition root DI wiring for teamIntelligenceRoutes (last step).
    20. Run full `yarn verify` — All 10 SPEC-240 acceptance scenarios, SPEC-238 dormant team jump, updated SPEC-231 tests, dashboardModulesCoverage.acceptance.test.ts (1-to-1 unit test for teamIntelligence.js), typecheck, oxlint, and all unit tests GREEN.

  REFERENCE_FILES:
    - docs/specs/240-actionable-team-intelligence.md — Authoritative SPEC-240 rules and 10 scenarios
    - docs/plans/237-configurable-review-sla.plan.md — SPEC-237 SLA target configuration (`getProjectReviewSla`, `slaBreachOnly`)
    - docs/plans/239-high-density-queue-and-triage.plan.md — SPEC-239 `Reviews` view search/scope filter (`queueSearch`) and layout conventions
    - src/modules/tracking/entities/tracking/trackedMr.ts — TrackedMr timestamps (`createdAt`, `lastReviewAt`, `approvedAt`, `mergedAt`, `reviews[]`, `assignment`, `sizeBlock`, `parkedAt`)
    - src/modules/statistics-insights/entities/stats/projectStats.schema.ts — ReviewStats (`timestamp`, `mrNumber`, `blocking`, `assignedBy`, `diffStats`, `categoryBreakdown`)
    - src/modules/statistics-insights/entities/stats/bugCategory.ts — Closed `BUG_CATEGORY_KEYS` set (`security`, `logic`, `performance`, `typeSafety`, `style`, `dependencies`)
    - src/modules/statistics-insights/interface-adapters/controllers/http/insights.routes.ts — Reference HTTP route plugin pattern in `statistics-insights`
    - src/modules/cli-configuration/usecases/projectConfig/updateProjectConfig.usecase.ts — Existing `maxDiffLines` update use case reused via DI
    - src/shared/foundation/guard.base.ts — Shared `createGuard()` foundation utility
    - src/dashboard/modules/teamView.js — Existing team view to refactor into blameless 2-tab view
    - src/dashboard/modules/teamTab.js — Legacy team tab with `/10` rings & nicknames to make blameless
    - src/dashboard/modules/reviewQueue.js — `parseConventionalTitle` scope extraction and queue lane/row structure
    - src/dashboard/modules/shellTranslations.js — EN & FR shell translation dictionary (parity enforced by test)
    - src/dashboard/index.html — Dashboard shell markup, `#team-tab-content`, `handleShellAction`, `showMemberQueue`
    - src/tests/acceptance/231-dashboard-team-and-worktree-views.acceptance.test.ts — Superseded SPEC-231 team assertions requiring update
    - src/tests/acceptance/238-dormant-pr-parking-policy.acceptance.test.ts — SPEC-238 team dormant jump contract to preserve intact
    - src/tests/acceptance/dashboardModulesCoverage.acceptance.test.ts — Mandatory 1-to-1 unit test guard for `src/dashboard/modules/*.js`
    - src/tests/units/dashboard/dashboardLayout.test.ts — Structural DOM & script invariants on `src/dashboard/index.html`

ACCEPTANCE_TEST:
  file: src/tests/acceptance/240-actionable-team-intelligence.acceptance.test.ts
  note: "SDD outer loop — written first by implementer, RED during impl, GREEN at the end"
```

## Architectural Decisions & Anti-Overengineering Assessment

1. **Dedicated `/api/team-intelligence` controller instead of mutating `/api/insights` (SRP + zero regression)**:
   - `GET /api/insights` and its 487-line test suite (`insights.routes.test.ts`) serve legacy developer/team insight structures (`overallLevel`, `averageLevels`, `title`).
   - Creating `teamIntelligence.routes.ts` (`GET /api/team-intelligence`, `PUT /api/team-intelligence/pairings`, `POST /api/team-intelligence/actions/apply`) keeps the new blameless domain 100% isolated from `/10` scoring data, enforces strict per-project `path` scoping, and avoids breaking any existing `insights.routes.test.ts` assertions.

2. **Reusing existing `UpdateProjectConfigUseCase` for `maxDiffLines` budget quick-apply (DIP + YAGNI)**:
   - `UpdateProjectConfigUseCase` already validates and persists `maxDiffLines` to `<projectPath>/.claude/reviews/config.json`.
   - `ApplyPreventiveActionUseCase` accepts an injected `updateProjectMaxDiffLines` port wired in `src/main/routes.ts` to `updateProjectConfig.execute({ path, patch: { maxDiffLines } })` — zero duplicated config parsing/writing and zero cross-module concrete coupling.

3. **Single lightweight state file (`.claude/reviews/team-intelligence.json`) instead of multiple stores (KISS)**:
   - Both `coReviewerPairings` (`Record<string, string>`) and `appliedPatternIds` (`string[]`) belong to the same per-project team intelligence state. One Zod schema, one `createGuard()` guard, one `FileSystemTeamIntelligenceStateGateway`, and one in-memory stub suffice.

4. **Strict path confinement & no auto-commits for preventive snippet writes (Security + Out of Scope compliance)**:
   - `FileSystemPreventiveActionFileGateway` only writes after explicit user confirmation (`Appliquer au dépôt` in the confirmation modal), confines writes to whitelisted repo-relative prefixes (`.claude/rules/`, `.claude/reviews/`, `.github/`, `docs/workshops/`), explicitly blocks `..`, absolute paths, and any `CODEOWNERS` file, and never runs `git commit` or `git push`.

5. **No redundant backend presenter class (YAGNI)**:
   - `GetTeamIntelligenceUseCase` returns a clean, JSON-serializable `TeamIntelligence` plain-data object with no domain class instances or internal fields to strip. All live queue-joining (`dormantCount`, `slaBreachCount`, per-author waiting counters, `Piste d'entraide`) happens in the pure dashboard presenter `src/dashboard/modules/teamIntelligence.js`.

6. **Accessible dual-panel DOM in `teamView.js` preserves SPEC-238 while defaulting to `Flux & Blocages`**:
   - Rendering standard WAI-ARIA `role="tablist"` + both `role="tabpanel"` elements (`#team-panel-flow` visible by default; `#team-panel-support` carrying `hidden` until clicked) guarantees instant client-side tab switching AND keeps SPEC-238's `238-dormant-pr-parking-policy.acceptance.test.ts` (`teamModel.members[0].waiting.dormant === 12` + `data-action="filter-member" data-author="thomas" data-lane="dormant"`) 100% green without modifying SPEC-238!
   - Neither tab renders any `/10` score, level ring/meter, gamified nickname/archetype, or competitive ranking.

7. **Focused scope — leave unrelated legacy modules untouched (`developerSheet.js`, `insightsReport.js`, `keyInsights.js`)**:
   - `teamView.js` and `teamTab.js` remove all `/10` scores, nicknames, and `open-developer` scorecard links so no scorecard is reachable from `Équipe`.
   - `developerSheet.js` (and `closeDevSheet()` in `index.html`) stays untouched so `dashboardLayout.test.ts` and `developerSheet.test.ts` (including SPEC-238's `dev-sheet-dormant`) remain green.
   - `insightsReport.js` (legacy HTML print report, 404 lines of tests) and `keyInsights.js` (`stats.html` analytics cards) stay untouched; SPEC-240's Markdown action plan export lives in `src/dashboard/modules/teamIntelligence.js` (`buildTeamActionPlanMarkdown`).

## Detailed Layer Breakdown

### Domain Layer (`src/modules/statistics-insights/entities/teamIntelligence/`)
- **`teamIntelligence.ts`**: Domain types, thresholds (`30d` window, `3` min completed PRs, `5` min reviews/scope for bus factor, `80%` bus-factor coverage, `7d` review load, `2x median` & `>= 6` overload threshold, `600` oversized-PR budget), and `extractScopeFromTitle()`.
- **`cycleTimeBreakdown.ts`**: Computes 30-day rolling average across `firstReviewWait`, `fixRounds`, and `finalApprovalWait`, compares against project SLA target (`slaTargetHours`), flags `primaryBottleneck` (`Goulot n°1`) + share %, and gates on `completedCount >= 3`.
- **`defectPatterns.ts`**: Aggregates rolling 30-day blocking findings from `ReviewStats[]` + `TrackedMr[]` by `BugCategory` and `oversized-pr`, computes share %, 15d-vs-15d trend, affected conventional-commit scopes, extra fix rounds impact, applied flag, and tailored preventive action (`config-budget` or `snippet` with Markdown template).
- **`knowledgeSilos.ts`**: Computes 7-day reviewer load + `teamMedian` + `isOverloaded` (`surchargé`), 30-day per-scope `busFactor` (scopes with `>= 5` reviews, exact integer 80% coverage), `busFactor === 1` silo flags with low-load `suggestedCoReviewer` + persisted `pairedCoReviewer`, and alphabetically sorted blameless `ContributorSupportProfile[]`.
- **`teamIntelligenceState.{ts,schema.ts,guard.ts,gateway.ts}`** & **`preventiveActionFile.gateway.ts`**: Persistence contract, Zod schema + `createGuard()` guard, and repository snippet-write contract.

### Application Layer (`src/modules/statistics-insights/usecases/teamIntelligence/`)
- **`getTeamIntelligence.usecase.ts`**: Project-scoped query combining `StatsGateway`, `ReviewRequestTrackingGateway`, `TeamIntelligenceStateGateway`, SLA config (`getProjectReviewSla`), and `maxDiffLines` config.
- **`toggleCoReviewerPairing.usecase.ts`**: Command persisting/clearing a scope's co-reviewer pairing in `TeamIntelligenceStateGateway`.
- **`applyPreventiveAction.usecase.ts`**: Command applying either a `config-budget` (`maxDiffLines`) update or a user-confirmed `snippet` file write, then recording `patternId` as applied.

### Interface Adapters (`src/modules/statistics-insights/interface-adapters/`)
- **Gateways**:
  - `teamIntelligenceState.fileSystem.gateway.ts` (`.claude/reviews/team-intelligence.json`)
  - `preventiveActionFile.fileSystem.gateway.ts` (confined repo-relative snippet writes, blocking `..` and `CODEOWNERS`)
- **HTTP Controller**:
  - `teamIntelligence.routes.ts` (`GET /api/team-intelligence`, `PUT /api/team-intelligence/pairings`, `POST /api/team-intelligence/actions/apply`)

### Dashboard Modules & Shell (`src/dashboard/`)
- **`modules/teamIntelligence.js`** (1-to-1 unit test): `buildTeamViewModel()` (with `Piste d'entraide` derivation and SPEC-238 legacy fallback), `buildTeamActionPlanMarkdown()`, and `renderPreventiveActionModalHtml()`.
- **`modules/teamView.js`**: Refactored blameless 2-tab view (`Flux & Blocages` default + `Entraide & Charge`), re-exporting `buildTeamViewModel`, zero `/10` or nicknames, all queue jumps intact (`jump-sla-breach`, `jump-dormant-lane`, `jump-scope`, `filter-member`, `filter-member-sla`).
- **`modules/teamTab.js`**: Refactored to eliminate `/10` rings, `/10` team strip, and developer nicknames; delegates to blameless team intelligence rendering.
- **`modules/shellTranslations.js`**: Full EN/FR key parity for all `teamIntel.*` strings.
- **`index.html` & `shell.css`**: `/api/team-intelligence` wiring, `activeTeamTab` state (reset on project switch), preventive action confirmation modal, clipboard + `.md` download for `Exporter le plan d'action`, and responsive styling.

### Composition Root (`src/main/routes.ts`)
- Instantiates `FileSystemTeamIntelligenceStateGateway` and `FileSystemPreventiveActionFileGateway`, wires `GetTeamIntelligenceUseCase` (with `getProjectReviewSla` + `loadProjectConfig`), `ToggleCoReviewerPairingUseCase`, and `ApplyPreventiveActionUseCase` (reusing `updateProjectConfig`), and registers `teamIntelligenceRoutes`.

## Impact on Existing Tests & Coexistence Notes

### Existing Tests Requiring Updates (Flagged Explicitly)

| Test File | Impact | Required Action |
|---|---|---|
| `src/tests/acceptance/231-dashboard-team-and-worktree-views.acceptance.test.ts` | **Breaking (Superseded by SPEC-240)** | Lines 99–113 assert the superseded SPEC-231 `data-action="open-developer"` scorecard sheet button and legacy Ember AI analysis notice (`il y a 2 mois`, `dave n'y figure pas`, `regenerate-analysis`, `export-report`). Update these 2 tests to reflect SPEC-240's blameless `Équipe` view (`Exporter le plan d'action`, zero `/10`, zero nicknames, `filter-member` queue jumps intact). Keep lines 115–145 (no `/10` + worktree tests) green! Note: line 96 checks `'1 to approve'` — either keep EN `'{{count}} to approve'` for `approve` counter or update expectation if renamed to `'1 ready'`. |
| `src/tests/units/dashboard/modules/teamView.test.ts` | **Breaking (Superseded by SPEC-240)** | Currently asserts legacy `model.members[0].levels`, `model.health`, `model.analysis`, `open-developer`, `regenerate-analysis`, `export-report`, and `il y a 2 mois`. Rewrite unit tests to cover the SPEC-240 `teamView.js` contract while **retaining** the SPEC-238 test at line 168 (`data-action="filter-member" data-author="carol" data-lane="dormant"`, `'2 dormantes'`, no nested `<button>`). |
| `src/tests/units/dashboard/modules/teamTab.test.ts` | **Breaking (Superseded by SPEC-240)** | Currently asserts `dev-level-ring`, `9`, `/10`, `title.sentinel`, `The Quality Guardian`, `openDevSheet`, and `team-health-strip`. Update unit tests to verify blameless rendering (zero `/10`, zero nicknames, empty state, non-scoring team intelligence output). |

### Existing Tests Preserved 100% Unchanged

| Test File | How Preserved |
|---|---|
| `src/tests/acceptance/238-dormant-pr-parking-policy.acceptance.test.ts` | Lines 463–512 call `buildTeamViewModel(insightsData, queueRows, NOW)` and `renderTeamViewHtml(teamModel, t)` asserting `teamModel.members[0].waiting.dormant === 12`, `'12 dormantes'`, and `data-action="filter-member" data-author="thomas" data-lane="dormant"`. Preserved seamlessly via legacy fallback in `buildTeamViewModel()` + dual-panel WAI-ARIA rendering in `renderTeamViewHtml()`. |
| `src/tests/acceptance/dashboardModulesCoverage.acceptance.test.ts` | Every `.js` module in `src/dashboard/modules/` maintains a 1-to-1 `.test.ts` mirror (including new `teamIntelligence.js` -> `teamIntelligence.test.ts`, plus preserved `teamView.js` and `teamTab.js`). |
| `src/tests/units/dashboard/dashboardLayout.test.ts` | Preserves `#view-team`, `#team-tab-content`, `#open-stats-sheet-btn`, and `closeDevSheet()` in `index.html`. |
| `src/tests/units/dashboard/modules/developerSheet.test.ts` | `developerSheet.js` untouched (no longer linked from `Équipe`). |
| `src/tests/units/dashboard/modules/insightsReport.test.ts` | `insightsReport.js` untouched; Markdown action plan lives in `teamIntelligence.js`. |
| `src/tests/units/interface-adapters/controllers/http/insights.routes.test.ts` | `insights.routes.ts` untouched; new endpoints live in `teamIntelligence.routes.ts`. |

### Coexistence with SPEC-237, SPEC-238 & SPEC-239

- **SPEC-237 (Configurable Review SLA)**: `GetTeamIntelligenceUseCase` consumes `getProjectReviewSla(projectPath).targetHours` (defaulting cleanly to `24` if SPEC-237 is not yet merged, and wiring seamlessly once present). Clicking the bottleneck hors-SLA button (`data-action="jump-sla-breach"`) or a contributor's `hors SLA` counter (`data-action="filter-member-sla"`) activates SPEC-237's `slaBreachOnly = true` filter on the `Reviews` view.
- **SPEC-238 (Dormant PR Parking Policy)**: `Flux & Blocages` displays a concise backlog-hygiene callout when `dormantCount > 0` jumping to `Dormantes` (`data-action="jump-dormant-lane"`), and `Entraide & Charge` keeps the clickable `dormantes` counter (`data-action="filter-member" data-author="..." data-lane="dormant"`).
- **SPEC-239 (High-Density Queue & Triage)**: Clicking any pattern or contributor scope badge (`data-action="jump-scope" data-scope="<scope>"`) switches to the `Reviews` view and populates SPEC-239's search/scope filter (`queueSearch = scope`, resetting `queuePage = 1`).

## Scenario Coverage Matrix

| # | Spec Scenario | Acceptance Test Verification | Unit Test Coverage |
|---|---|---|---|
| 1 | **blameless default view**: 20 completed reviews → `Flux & Blocages` active, cycle-time breakdown & top patterns shown, zero `/10` or nicknames | `GET /api/team-intelligence` + `renderTeamViewHtml` asserts `Flux & Blocages` `aria-selected="true"`, cycle-time & patterns present, `not.toMatch(/\/\s*10/)`, zero archetype/nickname strings | `getTeamIntelligence.usecase.test.ts`, `teamView.test.ts`, `teamTab.test.ts` |
| 2 | **insufficient history**: only 2 completed reviews in last 30 days → exact French empty state | `computeCycleTimeBreakdown` yields `hasEnoughData: false`; `renderTeamViewHtml` (FR) contains `Pas assez de pull requests terminées sur les 30 derniers jours pour analyser le cycle` | `cycleTimeBreakdown.test.ts`, `teamView.test.ts` |
| 3 | **bottleneck identification**: avg wait 18h, fix rounds 14h, final approval 9h → `Attente 1re review` highlighted as `Goulot n°1` (44%) with hors-SLA queue link | `computeCycleTimeBreakdown` yields `primaryBottleneck: 'firstReviewWait'`, `sharePercent: 44`; HTML shows `Attente 1re review`, `Goulot n°1`, `44%`, and `data-action="jump-sla-breach"` | `cycleTimeBreakdown.test.ts`, `teamView.test.ts` |
| 4 | **pattern scope jump**: click scope `checkout` on top pattern → switches to `Reviews` filtered on `checkout` | HTML renders clickable scope badge `data-action="jump-scope" data-scope="checkout"`; `index.html` handler switches view to `queue` and applies `checkout` scope filter | `defectPatterns.test.ts`, `teamView.test.ts` |
| 5 | **pattern preventive action**: click `Générer checklist PR + règle d’audit` → confirmation modal opens with Markdown snippet & `Appliquer au dépôt` action | `renderPreventiveActionModalHtml` renders escaped Markdown snippet + `Appliquer au dépôt` (`data-action="confirm-apply-pattern"`); `POST /api/team-intelligence/actions/apply` writes confined file & marks pattern applied | `defectPatterns.test.ts`, `applyPreventiveAction.usecase.test.ts`, `preventiveActionFile.fileSystem.gateway.test.ts`, `teamIntelligence.test.ts` |
| 6 | **budget quick-apply pattern**: click `Fixer le seuil projet à 600 lignes` on oversized-PR pattern → project `maxDiffLines` updates to 600 & pattern marked applied | `POST /api/team-intelligence/actions/apply` (`config-budget`, `maxDiffLines: 600`) updates project config to `600` and subsequent `GET /api/team-intelligence` returns `applied: true` | `defectPatterns.test.ts`, `applyPreventiveAction.usecase.test.ts`, `teamIntelligence.routes.test.ts`, `teamView.test.ts` |
| 7 | **knowledge silo detection**: `checkout` has 9/10 reviews by `@claire` → flagged `Bus factor 1` with co-reviewer pairing button | `computeKnowledgeSilos` returns `busFactor: 1`, `isSilo: true`, `primaryReviewer: 'claire'`, `primarySharePercent: 90`; HTML shows `Bus factor 1` and `Associer @` button | `knowledgeSilos.test.ts`, `teamView.test.ts` |
| 8 | **co-reviewer pairing**: click `Associer @hugo` on `checkout` silo → reflects active pairing (`Co-reviewer actif`) | `PUT /api/team-intelligence/pairings` persists `checkout -> hugo`; subsequent `GET /api/team-intelligence` returns `pairedCoReviewer: 'hugo'`, `hasActivePairing: true`; HTML shows `Co-reviewer actif` | `toggleCoReviewerPairing.usecase.test.ts`, `teamIntelligenceState.fileSystem.gateway.test.ts`, `teamIntelligence.routes.test.ts`, `teamView.test.ts` |
| 9 | **review-load overload flag**: `@claire` completed 19 reviews in 7 days while median is 6 → `@claire` flagged `surchargé` | `computeReviewLoad` yields `teamMedian: 6`, `claire.isOverloaded: true`; HTML renders `surchargé` pill for `@claire` | `knowledgeSilos.test.ts`, `teamView.test.ts` |
| 10 | **export action plan**: click `Exporter le plan d'action` → Markdown summary containing cycle-time bottleneck, top patterns, and silo actions | `buildTeamActionPlanMarkdown(model, t)` emits valid Markdown containing `Goulot n°1`, ranked patterns, and silo pairings with zero `/10` or nicknames | `teamIntelligence.test.ts`, `teamView.test.ts` |

