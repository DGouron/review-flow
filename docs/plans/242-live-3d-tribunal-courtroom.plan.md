# Plan: SPEC-242 — Live 3D Tribunal Courtroom

> Spec: [`docs/specs/242-live-3d-tribunal-courtroom.md`](../specs/242-live-3d-tribunal-courtroom.md)
> Status: planned

## Architectural Decisions & Anti-Overengineering Challenge

1. **New read-only bounded context `src/modules/tribunal/`**: Mirrors `src/modules/runtime-monitoring/` (SPEC-234). Tribunal is a strictly read-only visualization context that never mutates pull requests, never posts platform comments, and never couples back into `review-execution` or `claude-invocation` execution loops. It imports domain types/rules inward-only from `claude-invocation/entities/roleSession/`, `token-accounting/entities/tokenUsage/`, and `platform-integration/entities/egressScan/`.
2. **No redundant backend Presenter**: `TribunalProjectOverview` and `TribunalHearingSnapshot` are already UI-safe, redacted, provider-agnostic read models produced by the query use cases (matching `GetMonitoringSnapshotUseCase` in SPEC-234). Presentation mapping lives in the dashboard Humble Object modules (`tribunalCourtroom.js`, `tribunalGeometry.js`, `tribunalView.js`).
3. **Stateless HTTP polling (`GET /api/tribunal` + `GET /api/tribunal/:jobId`) instead of SSE/WebSocket**: Mirrors `monitoringPolling.js` (SPEC-234). Polling stops automatically when leaving the view or when `isLive === false` (completed hearings), avoids connection leaks, needs zero changes to `src/main/websocket.ts`, and is deterministically testable via Fastify `inject()`.
4. **Composite read gateway (`TribunalJobSourceCompositeGateway`)**: Mirrors `EmberReadDataCompositeGateway` (SPEC-189). Aggregates existing read sources (`pQueueAdapter`, `RoleSessionJobGateway`, `TokenUsageGateway`, `ReviewRequestTrackingGateway`, `loadProjectConfig`, and optional skill metadata) behind a single port so use cases stay concise (≤3 dependencies) and trivial to stub.
5. **Defense-in-depth secret redaction (`transcriptRedactor.ts`)**: Combines `createEgressScanner` (`secretShapeMode: 'redact'`, `outOfScopeMode: 'allow'`, `lengthMode: 'redact'`) with additional patterns for `Bearer`/`Basic` auth headers, PEM private keys, `.env` credential assignments, and ANSI escape stripping — and ignores raw `tool_result` stdout dumps at transcript parse time.
6. **Configurable per-project persona roster without breaking `reviewOrchestration.ts`**: Reads optional top-level `tribunal.personas` and `tribunal.providerLabel` from `.claude/reviews/config.json` (which `parseProjectConfig` safely preserves/ignores as unknown keys) plus optional persona metadata from the project's review skill file (e.g., `Dave` for `greffe`, `Zaz` for `contradiction`), falling back to clean provider-agnostic defaults.
7. **Option 3 Hybrid Avatars on 2D Canvas (zero external 3D libs / zero CDN)**: Offline editorial neon line-art SVG portrait medallions (`tribunalPortraits.js`) framed by counter-rotating 3D perspective-projected wireframe gyroscopic rings (`tribunalGeometry.js`) rendered in a thin Humble Object Canvas loop (`tribunalCanvasRenderer.js`, mirroring `emberAvatar.js` + `emberAvatarRenderer.js`).
8. **Dashboard module 1-to-1 test rule**: `src/tests/acceptance/dashboardModulesCoverage.acceptance.test.ts` enforces a strict 1-to-1 unit test in `src/tests/units/dashboard/modules/<name>.test.ts` for every `.js` file in `src/dashboard/modules/`. Every new dashboard module is split cleanly so each stays ≤200 lines and ≤30 lines/function.
9. **Navigation ordering & full-width stage**: `'tribunal'` is inserted at index 1 in `DASHBOARD_VIEWS = ['queue', 'tribunal', 'team', 'worktrees', 'monitoring']` so `'monitoring'` remains last (preserving `viewNavigation.test.ts` contract) and `#side-panel` (PR/Ember) is hidden while `activeView === 'tribunal'` so the 3-tier courtroom amphitheater + dedicated 2-tab side panel (`Compte-rendu d'audience` / `Fiche agent`) occupy full shell width (≥80% stage width, zero occlusion).

---

```yaml
PLAN:
  scope: 242-live-3d-tribunal-courtroom
  is_new_module: true

  ENTITIES:
    - name: HearingDomainModels
      file: src/modules/tribunal/entities/hearing/hearing.schema.ts
      guard: src/modules/tribunal/entities/hearing/hearing.guard.ts
      test: src/tests/units/modules/tribunal/entities/hearing/hearing.schema.test.ts
      factory: src/tests/factories/tribunalHearing.factory.ts
      notes: >
        Zod schemas + inferred types (null for absence, no undefined):
        HearingPhase ('opening' | 'audit' | 'contradiction' | 'verdict'),
        TribunalRoleStatus ('idle' | 'running' | 'done' | 'timeout' | 'failed'),
        HearingEventTag ('DISPATCH' | 'BLOCKER' | 'ARCHITECTURE' | 'CLEAN_CODE' | 'TESTS' | 'OBJECTION' | 'VERDICT' | 'SYSTEM'),
        TribunalRolePersona, TribunalRoleSnapshot, HearingEvent,
        TribunalHearingSummary, TribunalHearingSnapshot, TribunalProjectOverview.

    - name: RolePersonaRoster
      file: src/modules/tribunal/entities/hearing/rolePersonaRoster.ts
      test: src/tests/units/modules/tribunal/entities/hearing/rolePersonaRoster.test.ts
      notes: >
        Default persona catalog for all 7 ReviewRole entries (displayName, portraitPreset,
        voiceTagline FR/EN, accentColor, sandbox toolPermissions), per-project override merging
        (from project config or skill metadata, e.g. Dave for greffe, Zaz for contradiction),
        and 100% provider-agnostic providerLabel/modelLabel resolution (never hardcoding one vendor).

    - name: TranscriptRedactor
      file: src/modules/tribunal/entities/hearing/transcriptRedactor.ts
      test: src/tests/units/modules/tribunal/entities/hearing/transcriptRedactor.test.ts
      notes: >
        Pure secret redaction & sanitization: composes createEgressScanner
        (secretShapeMode: 'redact', outOfScopeMode: 'allow', lengthMode: 'redact')
        plus Bearer/Basic tokens, PEM private keys, env credential assignments,
        and ANSI stripping before any transcript text reaches the dashboard.

    - name: HearingDerivation
      file: src/modules/tribunal/entities/hearing/hearingDerivation.ts
      test: src/tests/units/modules/tribunal/entities/hearing/hearingDerivation.test.ts
      notes: >
        Pure domain derivation from raw job + roleSessions + live BackgroundSession[] +
        TokenUsageRecord[] + TranscriptMessageEntry[]:
        computes per-role TribunalRoleStatus (via roleSessionProgressOf + roleSessionTimeoutMs,
        preserving measured duration & token usage on timeout), active HearingPhase,
        chronologically ordered sanitized HearingEvent[] with recipient roles & event tags,
        and deterministic lifecycle fallback events when completed JSONL transcripts are absent.

  USECASES:
    - name: ListProjectTribunalHearingsUseCase
      file: src/modules/tribunal/usecases/listProjectTribunalHearings.usecase.ts
      test: src/tests/units/modules/tribunal/usecases/listProjectTribunalHearings.usecase.test.ts
      type: query
      input: "{ localPath: string; now: Date }"
      output: "Promise<TribunalProjectOverview>"
      notes: >
        Strictly scoped to one project (localPath). Resolves project review.mode ('single' | 'orchestrated'),
        lists active and recent orchestrated hearings, sets hasActiveOrchestratedReview for the nav live
        indicator, picks defaultJobId (active orchestrated review first, else most recent), and returns
        the resolved 7-role persona roster.

    - name: GetTribunalHearingUseCase
      file: src/modules/tribunal/usecases/getTribunalHearing.usecase.ts
      test: src/tests/units/modules/tribunal/usecases/getTribunalHearing.usecase.test.ts
      type: query
      input: "{ jobId: string; now: Date }"
      output: "Promise<TribunalHearingSnapshot | null>"
      notes: >
        Resolves full hearing snapshot for a jobId: reads raw job sources, queries live background
        sessions via RoleSessionGateway when live (degrading gracefully if listing fails), loads
        per-role TokenUsageRecord[] via TokenUsageGateway, reads session transcript entries via
        TribunalTranscriptGateway, redacts all text via redactTranscriptText, and derives the
        7 TribunalRoleSnapshot entries + ordered HearingEvent[] + totals.

  GATEWAYS:
    - name: TribunalTranscriptGateway
      contract: src/modules/tribunal/entities/hearing/tribunalTranscript.gateway.ts
      implementation: src/modules/tribunal/interface-adapters/gateways/tribunalTranscript.fileSystem.gateway.ts
      test: src/tests/units/modules/tribunal/interface-adapters/gateways/tribunalTranscript.fileSystem.gateway.test.ts
      stub: src/tests/stubs/tribunalTranscript.stub.ts
      methods:
        - "readSessionEntries(input: { sessionId: string; cwd: string }): Promise<TranscriptMessageEntry[]>"
      notes: >
        Locates JSONL transcript via ~/.claude/jobs/<shortId>/state.json + claudeProjectFolderOf(cwd)
        (mirroring ClaudeSessionCliGateway.transcriptOf). Extracts only SendMessage tool_use blocks,
        launch_role_session calls, and concise assistant text with timestamps; ignores raw tool_result
        stdout dumps; returns [] on missing/unreadable files.

    - name: TribunalJobSourceGateway
      contract: src/modules/tribunal/entities/hearing/tribunalJobSource.gateway.ts
      implementation: src/modules/tribunal/interface-adapters/gateways/tribunalJobSource.composite.gateway.ts
      test: src/tests/units/modules/tribunal/interface-adapters/gateways/tribunalJobSource.composite.gateway.test.ts
      stub: src/tests/stubs/tribunalJobSource.stub.ts
      methods:
        - "listProjectHearings(localPath: string): Promise<RawProjectHearingSources>"
        - "findHearingByJobId(jobId: string): Promise<RawHearingDetailSource | null>"
        - "readProjectPersonaOverrides(localPath: string): Promise<ProjectPersonaOverrides>"
      notes: >
        Composes getJobsStatus (active + recent jobs), RoleSessionJobGateway (roleSessions files),
        TokenUsageGateway (identifies completed orchestrated jobs by presence of `role` field on records),
        ReviewRequestTrackingGateway (MR title, URL, source/target branches), loadProjectConfig
        (review.mode, review.roleTimeoutMinutes, review.roles, optional tribunal.personas/providerLabel),
        and optional review skill persona metadata parser.

  CONTROLLERS:
    - name: tribunalRoutes
      file: src/modules/tribunal/interface-adapters/controllers/http/tribunal.routes.ts
      test: src/tests/units/modules/tribunal/interface-adapters/controllers/http/tribunal.routes.test.ts
      dependencies:
        - "listProjectTribunalHearings: Pick<ListProjectTribunalHearingsUseCase, 'execute'>"
        - "getTribunalHearing: Pick<GetTribunalHearingUseCase, 'execute'>"
        - "getRepositories: () => Array<{ localPath: string; enabled: boolean }>"
      notes: >
        Registers two read-only endpoints with `cache-control: no-store`:
        - GET /api/tribunal?path=<localPath> (validates path against enabled repositories, 400 on invalid/unknown path)
        - GET /api/tribunal/:jobId (validates jobId, returns 404 when hearing not found, 200 with TribunalHearingSnapshot)

  PRESENTERS: []
    # No separate backend Presenter class (YAGNI — see Architectural Decision #2).
    # Dashboard ViewModel & scene math live in pure Humble Object modules under src/dashboard/modules/.

  VIEWS:
    - name: tribunalTranslations
      file: src/dashboard/modules/tribunalTranslations.js
      test: src/tests/units/dashboard/modules/tribunalTranslations.test.ts
      notes: >
        Complete EN/FR translation dictionary merged into i18n.js (mirroring monitoringTranslations.js):
        nav tab (Tribunal / Courtroom), 3D Hearing CTA, 4 phases, event tags, voice dock,
        2-tab side panel (Compte-rendu d'audience / Court Transcript & Fiche agent / Agent Dossier),
        3D/2D mode labels, playback controls, status pills, single-mode banner, a/A text scaling labels.

    - name: tribunalPortraits
      file: src/dashboard/modules/tribunalPortraits.js
      test: src/tests/units/dashboard/modules/tribunalPortraits.test.ts
      notes: >
        7 offline editorial neon line-art SVG character bust medallions (custom recognizable silhouettes
        & role attributes for greffe, lot:bugs, lot:architecture, lot:lisibilite, lot:tests,
        contradiction, arbitre) + preset lookup + SVG data URI builder for offline Canvas Image rendering.

    - name: tribunalGeometry
      file: src/dashboard/modules/tribunalGeometry.js
      test: src/tests/units/dashboard/modules/tribunalGeometry.test.ts
      notes: >
        Pure 3D math & spatial layout (mirroring emberAvatar.js):
        wide 3-tier amphitheater coordinates (>=80% stage width: central greffe podium,
        wide front semicircle 4 lots, elevated upper bench contradiction + arbitre),
        camera state (default autoOrbit: false, drag orbit yaw/pitch, wheel zoom, reset),
        perspective projection, counter-rotating 3D wireframe gyroscopic rings per operational state,
        floor radar pulses, radial voice equalizer arc, curved 3D SendMessage particle arcs,
        automatic 2D nameplate collision avoidance (respecting a/A font scale), and depth-sorted avatar hit-testing.

    - name: tribunalCourtroom
      file: src/dashboard/modules/tribunalCourtroom.js
      test: src/tests/units/dashboard/modules/tribunalCourtroom.test.ts
      notes: >
        Pure hearing playback & courtroom state machine:
        playback cursor (live vs replay), manual step controls (<- / ->), 4-phase stepper jump,
        Play/Pause, 1x/2x speed, Replay, active speaker/quote derivation, active 3D message arcs
        at cursor, and role status/metrics projection for both 3D Stage and 2D Schematic.

    - name: tribunalView
      file: src/dashboard/modules/tribunalView.js
      test: src/tests/units/dashboard/modules/tribunalView.test.ts
      notes: >
        Pure Humble Object HTML builders (zero DOM access, escapeHtml, data-action delegation):
        header with project-scoped PR selector + Vue 3D/Schéma 2D toggle + a/A text-size toggle,
        single-mode project banner with quick-link to project settings,
        4-phase stepper + playback bar, 3D-only camera controls/hints (hidden in 2D mode),
        dedicated below-stage "À la parole / Now speaking" voice dock (zero occlusion),
        accessible keyboard-navigable 2D Schematic 3-tier card grid,
        and clean 2-tab side panel (Court Transcript with mini-portraits | Agent Dossier with portrait,
        status pill, voice tagline, provider-agnostic model, duration, tokens/cost, sandbox tools, statements).

    - name: tribunalPolling
      file: src/dashboard/modules/tribunalPolling.js
      test: src/tests/units/dashboard/modules/tribunalPolling.test.ts
      notes: >
        Fetch helpers (fetchTribunalOverview, fetchTribunalHearing) + createTribunalPoller
        (mirroring monitoringPolling.js) with automatic stop when view is hidden or hearing is completed.

    - name: tribunalCanvasRenderer
      file: src/dashboard/modules/tribunalCanvasRenderer.js
      test: src/tests/units/dashboard/modules/tribunalCanvasRenderer.test.ts
      notes: >
        Thin browser-only 2D Canvas renderer (lifecycle-tested like emberAvatarRenderer.test.ts):
        owns rAF handle & teardown, DPI resize, preloaded offline SVG medallion images,
        pointer drag-orbit, wheel zoom, click-to-select avatar callback, and prefers-reduced-motion
        guard (draws static frame with zero continuous rAF rotation/bobbing/particles when reduced motion active).

    - name: ExistingDashboardShellUpdates
      files:
        - src/dashboard/modules/viewNavigation.js (+ update src/tests/units/dashboard/modules/viewNavigation.test.ts)
        - src/dashboard/modules/reviewQueueView.js (+ update src/tests/units/dashboard/modules/reviewQueueView.test.ts)
        - src/dashboard/modules/liveReviews.js (+ update src/tests/units/dashboard/modules/liveReviews.test.ts)
        - src/dashboard/modules/prDetailPanel.js (+ update src/tests/units/dashboard/modules/prDetailPanel.test.ts)
        - src/dashboard/modules/i18n.js (+ merge tribunalTranslations)
        - src/dashboard/index.html (add #view-tribunal container, deep-link & delegated action wiring, side-panel visibility toggle, nav live indicator)
        - src/dashboard/shell.css (scoped .tribunal-* styles, below-stage voice dock, 2D schematic grid, a/A text scaling without horizontal overflow, prefers-reduced-motion overrides)

  WIRING:
    routes:
      - "Register tribunalRoutes in src/main/routes.ts (GET /api/tribunal and GET /api/tribunal/:jobId)"
    dependencies:
      - "Reuse existing tokenUsageGateway (FilesystemTokenUsageGateway), deps.reviewRequestTrackingGateway, getJobsStatus from pQueueAdapter, runClaude process runner"
      - "Instantiate RoleSessionJobFileSystemGateway(jobContextDirectory()), RoleSessionClaudeCliGateway(runClaude), TribunalTranscriptFileSystemGateway(), TribunalJobSourceCompositeGateway(...)"
      - "Instantiate ListProjectTribunalHearingsUseCase and GetTribunalHearingUseCase and pass into tribunalRoutes"

  IMPLEMENTATION_ORDER:
    - "0. Acceptance test (RED): src/tests/acceptance/live3dTribunalCourtroom.acceptance.test.ts — covers all 8 SPEC-242 scenarios end-to-end (HTTP API + redaction + timeout resilience + single-mode + dashboard modules integration)."
    - "1. Walking Skeleton — Entities & Redaction: hearing.schema.ts, hearing.guard.ts, tribunalHearing.factory.ts, rolePersonaRoster.ts, transcriptRedactor.ts, hearingDerivation.ts (+ unit tests)."
    - "2. Walking Skeleton — Gateway Contracts & Stubs: tribunalTranscript.gateway.ts, tribunalJobSource.gateway.ts, tribunalTranscript.stub.ts, tribunalJobSource.stub.ts."
    - "3. Walking Skeleton — Use Cases: listProjectTribunalHearings.usecase.ts, getTribunalHearing.usecase.ts (+ unit tests with stubs)."
    - "4. Walking Skeleton — HTTP Controller & Wiring: tribunal.routes.ts (+ Fastify inject unit test), wire into src/main/routes.ts (with real gateways in Step 5)."
    - "5. Concrete Backend Gateways: tribunalTranscript.fileSystem.gateway.ts, tribunalJobSource.composite.gateway.ts (+ temp-dir filesystem unit tests) and complete DI wiring in src/main/routes.ts."
    - "6. Dashboard Pure Modules (1-to-1 unit tests mandatory): tribunalTranslations.js (+ merge in i18n.js), tribunalPortraits.js, tribunalGeometry.js, tribunalCourtroom.js, tribunalView.js, tribunalPolling.js."
    - "7. Dashboard Canvas Renderer: tribunalCanvasRenderer.js (+ lifecycle unit test mirroring emberAvatarRenderer.test.ts)."
    - "8. Dashboard Shell Integrations: viewNavigation.js (Tribunal tab + live pulsing dot), reviewQueueView.js + liveReviews.js + prDetailPanel.js (Audience 3D / 3D Hearing CTAs + unit test updates), index.html, shell.css."
    - "9. Final Verification: live3dTribunalCourtroom.acceptance.test.ts GREEN, dashboardModulesCoverage.acceptance.test.ts GREEN, yarn verify (typecheck + lint + test:ci) GREEN, yarn format."

  REFERENCE_FILES:
    - src/modules/claude-invocation/entities/roleSession/reviewRole.ts — canonical 7 ReviewRole values & retired role migration
    - src/modules/claude-invocation/entities/roleSession/reviewOrchestration.ts — review.mode, roleTimeoutMinutes, default role models
    - src/modules/claude-invocation/entities/roleSession/roleSessionProgress.ts — roleSessionProgressOf timeout/status derivation
    - src/modules/claude-invocation/interface-adapters/gateways/roleSessionJob.fileSystem.gateway.ts — persisted roleSessions job files structure
    - src/modules/claude-invocation/interface-adapters/gateways/claudeSession.cli.gateway.ts — transcriptOf (~/.claude/projects/<folder>/<sessionId>.jsonl) & state.json lookup
    - src/modules/token-accounting/entities/tokenUsage/tokenUsage.schema.ts — per-role TokenUsageRecord with role, durationMs, turns, costUsd
    - src/modules/platform-integration/entities/egressScan/egressScan.scanner.ts — createEgressScanner secret-shape redaction
    - src/modules/runtime-monitoring/interface-adapters/controllers/http/monitoring.routes.ts — read-only HTTP route pattern with cache-control: no-store
    - src/dashboard/modules/emberAvatar.js — Humble Object pure 3D wireframe math pattern
    - src/dashboard/modules/emberAvatarRenderer.js — thin lifecycle-tested 2D Canvas rAF renderer pattern
    - src/dashboard/modules/monitoringPolling.js — dashboard view-bound poller pattern
    - src/dashboard/modules/monitoringTranslations.js — per-feature EN/FR translation module merged in i18n.js
    - src/dashboard/modules/viewNavigation.js — top-level shell navigation (keep 'monitoring' last)
    - src/dashboard/modules/prDetailPanel.js — Détail PR side panel actions (Audience 3D entry point)
    - src/dashboard/modules/reviewQueueView.js — running review row actions (Audience 3D entry point)
    - src/dashboard/modules/liveReviews.js — live review banner actions (Audience 3D entry point)
    - src/tests/acceptance/dashboardModulesCoverage.acceptance.test.ts — mandatory 1-to-1 unit test enforcement for src/dashboard/modules/*.js

ACCEPTANCE_TEST:
  file: src/tests/acceptance/live3dTribunalCourtroom.acceptance.test.ts
  note: "SDD outer loop — written first by implementer, RED during impl, GREEN at the end"
```

