# Implementation Plan: 238-dormant-pr-parking-policy

Spec: `docs/specs/238-dormant-pr-parking-policy.md`
Status: planned

```yaml
PLAN:
  scope: 238-dormant-pr-parking-policy
  is_new_module: false

  ENTITIES:
    - name: DormantPolicy
      file: src/modules/tracking/entities/tracking/dormantPolicy.ts
      test: src/tests/units/modules/tracking/entities/tracking/dormantPolicy.test.ts
      notes: >
        Pure domain constants and rules: ALLOWED_DORMANT_THRESHOLD_DAYS = [14, 30, 45, 60],
        DEFAULT_DORMANT_THRESHOLD_DAYS = 30, DORMANT_CONCENTRATION_THRESHOLD = 5,
        DormantThresholdDays union type (14 | 30 | 45 | 60), isDormantThresholdDays(),
        parseDormantThresholdDays(), and polite-close failure message constant
        ('Impossible de fermer certaines pull requests sur la plateforme').
        No unnecessary value-object/guard/schema ceremony (YAGNI).

    - name: TrackedMr (extended)
      file: src/modules/tracking/entities/tracking/trackedMr.ts
      test: src/tests/units/modules/tracking/interface-adapters/gateways/fileSystem/reviewRequestTracking.fileSystem.test.ts
      factory: src/tests/factories/trackedMr.factory.ts
      notes: >
        Add `parkedAt: string | null` to TrackedMr (null = active/not parked, ISO timestamp = parked locally).
        Keep `state` untouched so unparking (manual, undo, or auto-unpark) losslessly restores the exact
        underlying review state ('pending-review' | 'pending-fix' | 'pending-approval') and so
        ReconcileWithPlatformUseCase still catches PRs merged/closed externally on the platform.

    - name: ProjectConfig (extended)
      file: src/config/projectConfig.ts
      test: src/tests/units/config/projectConfig.test.ts
      notes: >
        Add optional `dormantThresholdDays?: DormantThresholdDays` to ProjectConfig, validated via
        parseDormantThresholdDays() in parseProjectConfig() (defaults to 30 when absent, throws on
        values outside [14, 30, 45, 60]). Export getProjectDormantThresholdDays(localPath).

    - name: ReviewRequestCloseGateway (contract)
      file: src/modules/platform-integration/entities/reviewRequestClose/reviewRequestClose.gateway.ts
      notes: >
        Single-method outbound port:
        `close(input: { projectPath: string; mrNumber: number }): Promise<void>`.
        Kept separate from NoteCommentPostGateway (ISP): comments continue to flow through
        EgressScannedNoteCommentPostGateway (SPEC-199), while close performs the non-destructive
        platform close command without deleting remote Git branches.

  USECASES:
    - name: ParkMergeRequestsUseCase
      file: src/modules/tracking/usecases/tracking/parkMergeRequests.usecase.ts
      test: src/tests/units/modules/tracking/usecases/tracking/parkMergeRequests.usecase.test.ts
      type: command
      input: "{ projectPath: string; mrIds: string[]; now?: () => Date }"
      output: "{ parked: string[]; notFound: string[] }"
      notes: >
        Single unified use case for parking 1 PR, bulk selected PRs, or all of an author's dormant PRs.
        Sets `parkedAt = now().toISOString()` on open MRs (skips already merged/closed).
        Makes zero platform API calls.

    - name: UnparkMergeRequestsUseCase
      file: src/modules/tracking/usecases/tracking/unparkMergeRequests.usecase.ts
      test: src/tests/units/modules/tracking/usecases/tracking/unparkMergeRequests.usecase.test.ts
      type: command
      input: "{ projectPath: string; mrIds: string[] }"
      output: "{ unparked: string[]; notFound: string[] }"
      notes: >
        Clears `parkedAt: null` on each matching MR, restoring it to its original lane.
        Serves single unpark, bulk unpark, and the confirmation toast `Annuler` (undo) affordance.

    - name: CloseDormantMergeRequestsUseCase
      file: src/modules/tracking/usecases/tracking/closeDormantMergeRequests.usecase.ts
      test: src/tests/units/modules/tracking/usecases/tracking/closeDormantMergeRequests.usecase.test.ts
      type: command
      input: "{ projectPath: string; mrIds: string[]; comment: string }"
      output: "Promise<{ closed: number[]; failed: number[]; error: string | null }>"
      notes: >
        Iterates over mrIds sequentially (matching NudgeAuthorsUseCase). For each open MR:
        (1) posts the comment through noteCommentPostGatewayFactory(mr.platform) (egress-scanned),
        (2) closes the PR/MR via reviewRequestCloseGatewayFactory(mr.platform) without deleting branch,
        (3) marks local tracking `state: 'closed', parkedAt: null`.
        On per-item error, leaves the MR untouched in Dormantes and records mr.mrNumber in `failed`.
        When `failed.length > 0`, returns error = 'Impossible de fermer certaines pull requests sur la plateforme'.

    - name: RecordPushUseCase (extended for auto-unpark)
      file: src/modules/tracking/usecases/tracking/recordPush.usecase.ts
      test: src/tests/units/modules/tracking/usecases/tracking/recordPush.usecase.test.ts
      type: command
      input: "{ projectPath: string; mrNumber: number; platform: 'gitlab' | 'github' }"
      output: "TrackedMr | null"
      notes: >
        After recording `lastPushAt`, if `trackedMr.parkedAt !== null`, clears `parkedAt: null`
        via trackingGateway.update() so the PR automatically returns to its active lane.
        Keeps the business rule in the use case layer rather than inside the FileSystem gateway.

    - name: RecordReviewCompletionUseCase (extended for auto-unpark)
      file: src/modules/tracking/usecases/tracking/recordReviewCompletion.usecase.ts
      test: src/tests/units/modules/tracking/usecases/tracking/recordReviewCompletion.usecase.test.ts
      type: command
      input: "RecordReviewCompletionInput (unchanged)"
      output: "TrackedMr | null"
      notes: >
        Include `parkedAt: null` in the existing trackingGateway.update() call so any new review
        or followup completion automatically unparks the MR.

    - name: TrackAssignmentUseCase (extended for auto-unpark & initialization)
      file: src/modules/tracking/usecases/tracking/trackAssignment.usecase.ts
      test: src/tests/units/modules/tracking/usecases/tracking/trackAssignment.usecase.test.ts
      type: command
      input: "TrackAssignmentInput (unchanged)"
      output: "TrackedMr"
      notes: >
        Initialize `parkedAt: null` in createNew(), and set `parkedAt: null` in updateExisting()
        so a re-assigned or reopened review request automatically unparks the MR.

    - name: TransitionStateUseCase & ReconcileWithPlatformUseCase (extended hygiene)
      file: src/modules/tracking/usecases/tracking/transitionState.usecase.ts
      test: src/tests/units/modules/tracking/usecases/tracking/reconcileWithPlatform.usecase.test.ts
      type: command
      input: "unchanged"
      output: "unchanged"
      notes: >
        Clear `parkedAt: null` when transitioning to terminal states ('merged' | 'closed') in
        TransitionStateUseCase, FileSystemReviewRequestTrackingGateway.archive(), and
        ReconcileWithPlatformUseCase so closed/merged items never retain stale parkedAt metadata.

    - name: UpdateProjectConfigUseCase (extended)
      file: src/modules/cli-configuration/usecases/projectConfig/updateProjectConfig.usecase.ts
      test: src/tests/units/modules/cli-configuration/usecases/projectConfig/updateProjectConfig.usecase.test.ts
      type: command
      input: "UpdateProjectConfigInput (patch gains dormantThresholdDays?: number | null)"
      output: "UpdateProjectConfigResult"
      notes: >
        Add 'dormantThresholdDays' to EDITABLE_PROJECT_CONFIG_KEYS and ProjectConfigPatch.
        Validate against ALLOWED_DORMANT_THRESHOLD_DAYS (14 | 30 | 45 | 60); null clears back to default 30.

  GATEWAYS:
    - name: FileSystemReviewRequestTrackingGateway (extended)
      contract: src/modules/tracking/entities/tracking/reviewRequestTracking.gateway.ts
      implementation: src/modules/tracking/interface-adapters/gateways/fileSystem/reviewRequestTracking.fileSystem.ts
      stub: src/tests/stubs/reviewRequestTracking.stub.ts
      methods: [loadTracking (normalize parkedAt ?? null), archive (clear parkedAt: null)]

    - name: GitHubReviewRequestCloseCliGateway
      contract: src/modules/platform-integration/entities/reviewRequestClose/reviewRequestClose.gateway.ts
      implementation: src/modules/platform-integration/interface-adapters/gateways/cli/reviewRequestClose.github.cli.gateway.ts
      stub: src/tests/stubs/reviewRequestClose.stub.ts
      test: src/tests/units/modules/platform-integration/interface-adapters/gateways/cli/reviewRequestClose.cli.test.ts
      methods:
        - "close({ projectPath, mrNumber }) -> executor('gh', ['pr', 'close', String(mrNumber), '--repo', projectPath])"
      notes: >
        Uses ArgvCommandExecutor (no shell string interpolation). Explicitly omits `--delete-branch`
        so the remote Git branch is always preserved.

    - name: GitLabReviewRequestCloseCliGateway
      contract: src/modules/platform-integration/entities/reviewRequestClose/reviewRequestClose.gateway.ts
      implementation: src/modules/platform-integration/interface-adapters/gateways/cli/reviewRequestClose.gitlab.cli.gateway.ts
      stub: src/tests/stubs/reviewRequestClose.stub.ts
      test: src/tests/units/modules/platform-integration/interface-adapters/gateways/cli/reviewRequestClose.cli.test.ts
      methods:
        - "close({ projectPath, mrNumber }) -> executor('glab', ['mr', 'close', String(mrNumber), '--repo', projectPath])"
      notes: >
        Uses defaultGitLabArgvExecutor (scoped GitLab token env + argv safety).
        Does not delete the source branch.

  CONTROLLERS:
    - name: dormantPolicyRoutes
      file: src/modules/tracking/interface-adapters/controllers/http/dormantPolicy.routes.ts
      test: src/tests/units/modules/tracking/interface-adapters/controllers/http/dormantPolicy.routes.test.ts
      dependencies:
        - parkMergeRequests: ParkMergeRequestsUseCase
        - unparkMergeRequests: UnparkMergeRequestsUseCase
        - closeDormantMergeRequests: CloseDormantMergeRequestsUseCase
        - logger: Logger
      endpoints:
        - "POST /api/mr-tracking/park — { projectPath, mrIds } -> { success, parked, notFound }"
        - "POST /api/mr-tracking/unpark — { projectPath, mrIds } -> { success, unparked, notFound }"
        - "POST /api/mr-tracking/close-dormant — { projectPath, mrIds, comment } -> { success, closed, failed, error }"

    - name: mrTrackingRoutes (extended)
      file: src/modules/tracking/interface-adapters/controllers/http/mrTracking.routes.ts
      test: src/tests/units/modules/tracking/interface-adapters/controllers/http/mrTracking.routes.test.ts
      dependencies:
        - "add optional getDormantThresholdDays?: (projectPath: string) => DormantThresholdDays"
      notes: >
        GET /api/mr-tracking excludes parked MRs (`parkedAt !== null`) from `pendingFix` and
        `pendingApproval`, returns them in a dedicated `parked` array (also enriched by
        MrDiffStatsPresenter), and includes `dormantThresholdDays` in the response.

    - name: mrTrackingAdvancedRoutes (extended)
      file: src/modules/tracking/interface-adapters/controllers/http/mrTrackingAdvanced.routes.ts
      test: src/tests/units/modules/tracking/interface-adapters/controllers/http/mrTrackingAdvanced.routes.test.ts
      notes: >
        Filter out `mr.parkedAt !== null` in POST /api/mr-tracking/followup-importants so parked MRs
        are excluded from automated batch follow-ups.

    - name: projectConfigRoutes (extended)
      file: src/modules/cli-configuration/interface-adapters/controllers/http/projectConfig.routes.ts
      test: src/tests/units/modules/cli-configuration/interface-adapters/controllers/http/projectConfig.routes.test.ts
      notes: >
        Add `dormantThresholdDays` to patchBodySchema and extractPatch(), parsing numeric or string
        values cleanly and forwarding invalid values to UpdateProjectConfigUseCase for validation.

  PRESENTERS:
    - name: reviewQueue (dashboard model builder — pure)
      file: src/dashboard/modules/reviewQueue.js
      test: src/tests/units/dashboard/modules/reviewQueue.test.ts
      input: >
        "{ pendingFix, pendingApproval, parked?, activeJobs, projectAliases, nowMs, activeLane,
        authorFilter, dormantThresholdDays? }"
      output: >
        "{ activeLane, authorFilter, dormantThresholdDays, lanes (approve|fix|review|dormant|parked),
        authors, rows, allRows, dormantIds, dormantConcentrations }"
      notes: >
        - Adds 'parked' lane to QUEUE_LANES (excluded from active lanes approve/fix/review/dormant
          and future SLA breach counts).
        - Uses configurable dormantThresholdDays (default 30) instead of hardcoded 30.
        - Computes `dormantConcentrations`: authors with >= 5 dormant PRs in the active project
          ({ author, count, mrIds }), sorted descending by count.
        - Defensively routes any item with `parkedAt !== null` into 'parked' even if passed via
          pendingFix/pendingApproval.

    - name: teamView (dashboard model builder + humble renderer — extended)
      file: src/dashboard/modules/teamView.js
      test: src/tests/units/dashboard/modules/teamView.test.ts
      notes: >
        Displays each developer's current dormant PR count (`waiting.dormant`, automatically excluding
        parked PRs since they are in lane 'parked') as an independent clickable button
        (`data-action="filter-member" data-author="..." data-lane="dormant"`) outside `.member-main`
        (avoiding invalid nested buttons) so clicking it jumps straight to Reviews -> Dormantes
        filtered on that author regardless of other lanes.

  VIEWS:
    - name: reviewQueueView (extended)
      file: src/dashboard/modules/reviewQueueView.js
      test: src/tests/units/dashboard/modules/reviewQueueView.test.ts
      notes: >
        - Renders `Parquées` lane tab + context text, using dynamic `model.dormantThresholdDays`.
        - Renders row selection checkboxes on tracked rows + contextual bulk selection bar when
          `selectedIds.length > 0` (`Parquer`, and in Dormantes `Fermer sur GitHub/GitLab`;
          in Parquées `Réactiver`).
        - Renders contextual dormant concentration banner(s) in `Dormantes` for each author with >= 5
          dormant PRs: author name + count + 3 one-click actions (filter by author,
          `Parquer ses N PR` / `Parquer (N)`, `Fermer sur GitHub/GitLab`).
        - Row actions: `Parquer` button on dormant/active rows; `Réactiver` button on parked rows.

    - name: dormantCloseModal (new pure humble module)
      file: src/dashboard/modules/dormantCloseModal.js
      test: src/tests/units/dashboard/modules/dormantCloseModal.test.ts
      notes: >
        Required to have matching unit test (enforced by dashboardModulesCoverage.acceptance.test.ts).
        Builds confirmation modal viewmodel (author label, PR count, repository slug, platform label,
        pre-filled editable comment in active dashboard language FR/EN mentioning inactivity, intact
        Git branch, and reopenability) and renders `<dialog>` form HTML.

    - name: settingsModal (extended)
      file: src/dashboard/modules/settingsModal.js
      test: src/tests/units/dashboard/modules/settingsModal.test.ts
      notes: >
        Add `dormantThresholdDays` select (14, 30, 45, 60; default 30) to EDITABLE_KEYS,
        buildSettingsViewModel, renderSettingsModalHtml, and validateDormantThresholdDays.

    - name: developerSheet (extended)
      file: src/dashboard/modules/developerSheet.js
      test: src/tests/units/dashboard/modules/developerSheet.test.ts
      notes: >
        Accept optional 4th argument `dormantContext = null` ({ dormantCount, dormantMrIds }).
        When dormantCount > 0, renders dormant summary with one-click `Parquer ses N PR dormantes`
        action and jump-to-dormant link. Backward compatible with existing 3-arg callers/tests.

    - name: prDetailPanel (extended)
      file: src/dashboard/modules/prDetailPanel.js
      test: src/tests/units/dashboard/modules/prDetailPanel.test.ts
      notes: >
        Support `lane === 'parked'` next-step wording and park/unpark action button in detail panel.

    - name: shellTranslations, i18n, shell.css, index.html (dashboard wiring)
      files:
        - src/dashboard/modules/shellTranslations.js
        - src/dashboard/modules/i18n.js
        - src/dashboard/shell.css
        - src/dashboard/index.html
      notes: >
        - Add EN + FR translations for parked lane, concentration banner, bulk selection bar,
          dormant close modal, undo toast, developer sheet dormant block, and settings threshold field.
        - Enhance showToast() in index.html to accept optional `{ actionLabel, onAction, durationMs }`
          for immediate `Annuler` undo button after any single/bulk/author park action.
        - Add `<dialog id="dormant-close-modal">` and wire click/change handlers in handleShellAction
          (toggle row selection, select all, park single/bulk/author, unpark, open/submit close modal).
        - Re-render queue immediately after saving `dormantThresholdDays` in Settings modal.

  WIRING:
    routes:
      - Register `dormantPolicyRoutes` in `src/main/routes.ts` with ParkMergeRequestsUseCase,
        UnparkMergeRequestsUseCase, CloseDormantMergeRequestsUseCase, and deps.logger.
      - Pass `getDormantThresholdDays: (projectPath) => getProjectDormantThresholdDays(projectPath)`
        to `mrTrackingRoutes` in `src/main/routes.ts`.
    dependencies:
      - Instantiate `gitHubReviewRequestCloseGateway = new GitHubReviewRequestCloseCliGateway(defaultGitHubArgvExecutor)`
        and `gitLabReviewRequestCloseGateway = new GitLabReviewRequestCloseCliGateway(defaultGitLabArgvExecutor)`
        in `src/main/routes.ts` (next to `noteCommentPostGatewayFactory`).
      - Reuse existing egress-scanned `noteCommentPostGatewayFactory` inside CloseDormantMergeRequestsUseCase.

  IMPLEMENTATION_ORDER:
    # === SLICE 1: Walking Skeleton — Configurable Threshold + Local Parking + Auto-Unpark + Queue/Team UI ===
    1. src/tests/acceptance/238-dormant-pr-parking-policy.acceptance.test.ts — Outer-loop SDD acceptance test covering all 10 spec scenarios (stays RED until slices complete)
    2. src/modules/tracking/entities/tracking/dormantPolicy.ts (+ unit test) — Domain constants & threshold validation
    3. src/modules/tracking/entities/tracking/trackedMr.ts + src/tests/factories/trackedMr.factory.ts + src/tests/stubs/reviewRequestTracking.stub.ts — Add `parkedAt: string | null`
    4. src/modules/tracking/interface-adapters/gateways/fileSystem/reviewRequestTracking.fileSystem.ts (+ unit test) — Normalize `parkedAt ?? null` on load, clear on archive
    5. src/config/projectConfig.ts (+ unit test) — Parse & expose `dormantThresholdDays`
    6. src/modules/cli-configuration/usecases/projectConfig/updateProjectConfig.usecase.ts (+ unit test) + projectConfig.routes.ts (+ unit test) — Editable per-project `dormantThresholdDays`
    7. src/modules/tracking/usecases/tracking/parkMergeRequests.usecase.ts (+ unit test) — Non-destructive local park
    8. src/modules/tracking/usecases/tracking/unparkMergeRequests.usecase.ts (+ unit test) — Local unpark / undo
    9. src/modules/tracking/usecases/tracking/recordPush.usecase.ts, recordReviewCompletion.usecase.ts, trackAssignment.usecase.ts, transitionState.usecase.ts, reconcileWithPlatform.usecase.ts (+ unit tests) — Auto-unpark on push/review/reopen & cleanup on merge/close
    10. src/modules/tracking/interface-adapters/controllers/http/mrTracking.routes.ts, mrTrackingAdvanced.routes.ts, dormantPolicy.routes.ts (park/unpark) (+ unit tests)
    11. src/dashboard/modules/settingsModal.js, reviewQueue.js, reviewQueueView.js, teamView.js, developerSheet.js, prDetailPanel.js, shellTranslations.js, i18n.js (+ unit tests) — Slice 1 dashboard UI
    12. src/main/routes.ts + src/dashboard/index.html + src/dashboard/shell.css — Slice 1 wiring + undo toast (`yarn verify` green for Slice 1)

    # === SLICE 2: Polite Platform Batch Close (Explicit Opt-In) ===
    13. src/modules/platform-integration/entities/reviewRequestClose/reviewRequestClose.gateway.ts + src/tests/stubs/reviewRequestClose.stub.ts — Outbound close port & test stub
    14. src/modules/platform-integration/interface-adapters/gateways/cli/reviewRequestClose.github.cli.gateway.ts & reviewRequestClose.gitlab.cli.gateway.ts (+ unit tests verifying argv args and NO branch deletion flags)
    15. src/modules/tracking/usecases/tracking/closeDormantMergeRequests.usecase.ts (+ unit test covering full success, comment+close order, branch untouched, partial failure with exact French error message)
    16. src/modules/tracking/interface-adapters/controllers/http/dormantPolicy.routes.ts (add POST /api/mr-tracking/close-dormant + unit test) + src/main/routes.ts wiring
    17. src/dashboard/modules/dormantCloseModal.js (+ unit test) + wire modal & `Fermer sur GitHub/GitLab` triggers in reviewQueueView.js, shellTranslations.js, index.html, shell.css
    18. Run full `yarn verify` — Acceptance test (all 10 scenarios) + dashboardModulesCoverage + all unit tests GREEN

  REFERENCE_FILES:
    - src/modules/tracking/entities/tracking/trackedMr.ts — TrackedMr shape & null conventions
    - src/modules/tracking/interface-adapters/gateways/fileSystem/reviewRequestTracking.fileSystem.ts — loadTracking backward-compat normalization pattern (lines 45-50)
    - src/modules/tracking/usecases/tracking/nudgeAuthors.usecase.ts — Batch per-MR platform action with partial failure accounting
    - src/modules/tracking/interface-adapters/controllers/http/nudgeAuthors.routes.ts — Zod-validated Fastify route plugin pattern
    - src/modules/platform-integration/interface-adapters/gateways/egressScanned.noteCommentPost.gateway.ts — Mandatory SPEC-199 egress scan sink for all posted comments
    - src/modules/platform-integration/interface-adapters/gateways/threadFetch.github.gateway.ts — defaultGitHubArgvExecutor pattern
    - src/modules/platform-integration/interface-adapters/gateways/threadFetch.gitlab.gateway.ts — defaultGitLabArgvExecutor (scoped token) pattern
    - src/config/projectConfig.ts — ProjectConfig parsing & getter helpers
    - src/modules/cli-configuration/usecases/projectConfig/updateProjectConfig.usecase.ts — Whitelisted project config patch validation
    - src/dashboard/modules/settingsModal.js — Humble dialog modal pattern
    - src/dashboard/modules/reviewQueue.js & reviewQueueView.js — Queue model & lane/row rendering
    - src/dashboard/modules/teamView.js & developerSheet.js — Team cards and developer sheet rendering
    - src/tests/acceptance/dashboardModulesCoverage.acceptance.test.ts — 1-to-1 test requirement for every src/dashboard/modules/*.js file

ACCEPTANCE_TEST:
  file: src/tests/acceptance/238-dormant-pr-parking-policy.acceptance.test.ts
  note: "SDD outer loop — written first by implementer, RED during impl, GREEN at the end"
```

## Architectural Decisions

1. **`parkedAt: string | null` on `TrackedMr` instead of adding `'parked'` to `TrackedMr['state']`**:
   - Keeps platform review lifecycle state (`pending-review | pending-fix | pending-approval | approved | merged | closed`) intact so unparking (manual, toast undo, or auto-unpark) is 100% lossless without needing a `previousState` field.
   - Allows `ReconcileWithPlatformUseCase` (`getActiveMrs`) to keep reconciling externally merged/closed PRs even while locally parked.
   - `GET /api/mr-tracking` separates `parked` from `pendingFix` / `pendingApproval`, ensuring parked PRs are excluded from active lanes (`approve`, `fix`, `review`, `dormant`), batch follow-ups, and future SLA breach counts (SPEC-237).

2. **Auto-unpark rule placed in Use Cases, not in the FileSystem Gateway**:
   - Clearing `parkedAt: null` on new push (`RecordPushUseCase`), new review completion (`RecordReviewCompletionUseCase`), and re-assigned/reopened review (`TrackAssignmentUseCase`) lives in the application layer so any gateway implementation (FileSystem or InMemory stub) enforces the exact same domain behavior.

3. **Separate `ReviewRequestCloseGateway` + reuse `NoteCommentPostGateway` (egress-scanned)**:
   - Every user-edited closing comment travels through the existing `EgressScannedNoteCommentPostGateway` (SPEC-199), preventing accidental secret leakage on GitHub/GitLab.
   - Closing uses dedicated CLI gateways with `ArgvCommandExecutor`:
     - GitHub: `gh pr close <mrNumber> --repo <projectPath>` (never passes `--delete-branch`)
     - GitLab: `glab mr close <mrNumber> --repo <projectPath>` (scoped GitLab token executor, preserves source branch)
   - Sequential per-MR execution with `try/catch` guarantees partial failures leave failed PRs in `Dormantes` while succeeding PRs move to `closed`, returning the exact French error message `Impossible de fermer certaines pull requests sur la plateforme`.

4. **Dedicated `dormantCloseModal.js` humble module**:
   - Keeps `reviewQueueView.js` (already 183 lines) below the 200-line lint warning threshold and makes pre-filled FR/EN closing message templates and modal markup cleanly unit-testable (satisfying `dashboardModulesCoverage.acceptance.test.ts`).

5. **Independent clickable dormant counter in `teamView.js`**:
   - Currently `.member-waiting` sits inside `<button class="member-main">` whose `data-lane` uses `LANE_PRIORITY = ['fix', 'approve', 'dormant', 'review']`. Moving `.member-waiting` outside `<button class="member-main">` and rendering each counter (including `dormant`) as its own `<button data-action="filter-member" data-author="..." data-lane="dormant">` ensures valid HTML (no nested buttons) and guarantees clicking `12 dormantes` always jumps to `Reviews` → `Dormantes` filtered on that author.

6. **SLA Exclusion Contract (forward compatibility with SPEC-237)**:
   - SPEC-237 (`237-configurable-review-sla.md`) is currently `drafted` and not yet implemented in `src/`. By isolating parked items into `lane: 'parked'` in `reviewQueue.js` and returning them in a separate `parked` field from `GET /api/mr-tracking`, parked PRs are guaranteed by construction to be excluded from active lanes and SLA breach calculations once SPEC-237 lands.

## Iteration / Slicing Recommendation

**Recommendation: 2 small vertical slices** (can live on one feature branch/PR, implemented sequentially with `yarn verify` green after each slice):

- **Slice 1 — Walking Skeleton (Configurable Dormant Threshold + Non-Destructive Parking + Auto-Unpark + Queue/Team/Settings UI)**:
  - Covers 8 of 10 scenarios (threshold config, single park, toast undo, auto-unpark on activity, concentration banner >= 5, no banner < 5, bulk park by author, team dormant jump).
  - Zero platform write calls; establishes the full data model, config persistence, queue lanes, selection bar, and undo UX.
- **Slice 2 — Polite Platform Batch Close (Explicit Opt-In)**:
  - Covers the remaining 2 scenarios (polite batch close preserving branches, partial close failure with exact French error message).
  - Adds `ReviewRequestCloseGateway` (`gh pr close` / `glab mr close`), `CloseDormantMergeRequestsUseCase`, `POST /api/mr-tracking/close-dormant`, and `dormantCloseModal.js`.

