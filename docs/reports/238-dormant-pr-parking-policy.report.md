# Report — 238 Park or close dormant pull requests to keep the active queue clean

Spec: [docs/specs/238-dormant-pr-parking-policy.md](../specs/238-dormant-pr-parking-policy.md)
Plan: [docs/plans/238-dormant-pr-parking-policy.plan.md](../plans/238-dormant-pr-parking-policy.plan.md)

## Outcome

ReviewFlow now lets reviewers keep their active review queue clean without destroying colleagues' work:

1. **Configurable dormant inactivity threshold**: Each project can configure `dormantThresholdDays` (`14`, `30`, `45`, or `60`, default `30`) via Project Settings (`PATCH /api/project-config`). Open tracked pull requests with no activity beyond that threshold automatically move to the `Dormantes` lane.
2. **Non-destructive local parking**: Reviewers can park pull requests individually (from a queue row or detail panel), in bulk (from row checkboxes + selection bar), or by author (from the dormant concentration banner or developer detail sheet). Parked items move to `Parquées`, are excluded from active lanes and batch follow-ups, trigger zero writes on GitHub/GitLab, offer immediate toast `Annuler` undo, and automatically unpark when new platform activity arrives (push, review/followup completion, or reassignment/reopen).
3. **Dormant concentration visibility**: Authors with 5 or more dormant pull requests in a project surface a contextual summary banner in `Dormantes` with one-click filter, bulk park, and batch close triggers. In `Équipe`, each developer card shows their dormant pull request count as an independent clickable button jumping straight to `Reviews → Dormantes` filtered on that author.
4. **Explicit polite platform closing**: Closing dormant pull requests on GitHub or GitLab is strictly manual behind a confirmation modal (`dormantCloseModal.js`) listing author, PR count, repository, and an editable comment pre-filled in FR/EN stating that the Git branch remains intact and can be reopened at any time. Comments flow through the egress-scanned `NoteCommentPostGateway` (SPEC-199), and platform close commands (`gh pr close` / `glab mr close` via `ArgvCommandExecutor`) never delete remote branches. Partial failures leave failed PRs in `Dormantes` and return `Impossible de fermer certaines pull requests sur la plateforme`.

## What Changed

### Domain & Config
- `src/modules/tracking/entities/tracking/dormantPolicy.ts` — domain constants (`ALLOWED_DORMANT_THRESHOLD_DAYS`, `DEFAULT_DORMANT_THRESHOLD_DAYS`, `DORMANT_CONCENTRATION_THRESHOLD`, `DORMANT_CLOSE_PARTIAL_FAILURE_MESSAGE`) and threshold guards/parser.
- `src/modules/tracking/entities/tracking/trackedMr.ts` — added `parkedAt: string | null` (preserving underlying review `state` losslessly).
- `src/modules/platform-integration/entities/reviewRequestClose/reviewRequestClose.gateway.ts` — outbound port `ReviewRequestCloseGateway`.
- `src/config/projectConfig.ts` — added `dormantThresholdDays?: DormantThresholdDays`, validation in `parseProjectConfig()`, and `getProjectDormantThresholdDays()`.

### Use Cases
- `src/modules/tracking/usecases/tracking/parkMergeRequests.usecase.ts` — local non-destructive parking (zero platform calls).
- `src/modules/tracking/usecases/tracking/unparkMergeRequests.usecase.ts` — local unparking (single, bulk, and toast undo).
- `src/modules/tracking/usecases/tracking/closeDormantMergeRequests.usecase.ts` — sequential comment (egress-scanned) → platform close (branch preserved) → local `state: 'closed', parkedAt: null`, with partial failure handling.
- `src/modules/tracking/usecases/tracking/recordPush.usecase.ts`, `recordReviewCompletion.usecase.ts`, `trackAssignment.usecase.ts` — auto-unpark on new platform activity.
- `src/modules/tracking/usecases/tracking/transitionState.usecase.ts`, `reconcileWithPlatform.usecase.ts` — clear `parkedAt: null` on terminal states (`merged` / `closed`).
- `src/modules/cli-configuration/usecases/projectConfig/updateProjectConfig.usecase.ts` — whitelisted and validated `dormantThresholdDays`.

### Gateways, Controllers & Composition Root
- `src/modules/platform-integration/interface-adapters/gateways/cli/reviewRequestClose.github.cli.gateway.ts` — `gh pr close <mrNumber> --repo <projectPath>` (never passes `--delete-branch`).
- `src/modules/platform-integration/interface-adapters/gateways/cli/reviewRequestClose.gitlab.cli.gateway.ts` — `glab mr close <mrNumber> --repo <projectPath>` via scoped argv executor.
- `src/modules/tracking/interface-adapters/gateways/fileSystem/reviewRequestTracking.fileSystem.ts` — normalize `parkedAt ?? null` on load, clear on `archive()`.
- `src/modules/tracking/interface-adapters/controllers/http/dormantPolicy.routes.ts` — `POST /api/mr-tracking/park`, `POST /api/mr-tracking/unpark`, `POST /api/mr-tracking/close-dormant`.
- `src/modules/tracking/interface-adapters/controllers/http/mrTracking.routes.ts` — separate `parked[]` from active lanes and return `dormantThresholdDays`.
- `src/modules/tracking/interface-adapters/controllers/http/mrTrackingAdvanced.routes.ts` — exclude parked MRs from `followup-importants`.
- `src/modules/cli-configuration/interface-adapters/controllers/http/projectConfig.routes.ts` — accept and forward `dormantThresholdDays`.
- `src/main/routes.ts` — wire `dormantPolicyRoutes`, close CLI gateways, and `getDormantThresholdDays`.

### Dashboard UI & Translations
- `src/dashboard/modules/dormantCloseModal.js` — pure confirmation modal viewmodel, FR/EN default polite closing comments, comment validation, and dialog HTML renderer.
- `src/dashboard/modules/reviewQueue.js` — `parked` lane, configurable `dormantThresholdDays`, `dormantConcentrations` (`>= 5` per author).
- `src/dashboard/modules/reviewQueueView.js` — `Parquées` tab, dynamic threshold wording, concentration banner, row checkboxes, bulk selection bar, row park/unpark buttons.
- `src/dashboard/modules/teamView.js` — independent clickable waiting/dormant counter buttons outside `.member-main` (valid HTML, no nested `<button>`).
- `src/dashboard/modules/developerSheet.js` — optional 4th parameter `dormantContext` with dormant count, jump-to-dormant button, and bulk park-by-author button.
- `src/dashboard/modules/prDetailPanel.js` — `parked` lane next-step wording and park/unpark action button.
- `src/dashboard/modules/settingsModal.js`, `i18n.js`, `shellTranslations.js`, `shell.css`, `index.html` — threshold selector, undo toast affordance, `<dialog id="dormant-close-modal">`, and full event wiring.

## Verification

```yaml
FINAL_REPORT:
  STATUS: OK Clean
  FILES_CREATED: 14
  TESTS_TOTAL: 1566
  TESTS_PASSED: 1566
  REVIEW_ITERATIONS: 2
  VIOLATIONS_FOUND: 5
  VIOLATIONS_FIXED: 5
  REMAINING_ISSUES: []
  ACCEPTANCE_TEST:
    file: src/tests/acceptance/238-dormant-pr-parking-policy.acceptance.test.ts
    status: GREEN
  QUALITY_GATES:
    format_check: PASS (0 issues across 1429 files)
    typecheck: PASS (0 errors)
    lint: PASS (0 errors; 0 warnings on new Slice 2 files)
    dashboard_modules_coverage: PASS (3/3)
  SPEC_COVERAGE:
    - OK configurable dormant threshold (14/30/45/60, default 30) → 238-dormant-pr-parking-policy.acceptance.test.ts + projectConfig.test.ts + updateProjectConfig.usecase.test.ts + settingsModal.test.ts
    - OK park single PR (local only, 0 platform writes) → 238-dormant-pr-parking-policy.acceptance.test.ts + parkMergeRequests.usecase.test.ts + dormantPolicy.routes.test.ts
    - OK undo park via toast Annuler → 238-dormant-pr-parking-policy.acceptance.test.ts + unparkMergeRequests.usecase.test.ts
    - OK auto-unpark on push / review / reopen → 238-dormant-pr-parking-policy.acceptance.test.ts + recordPush/recordReviewCompletion/trackAssignment unit tests
    - OK concentration banner (>= 5 dormant PRs) → 238-dormant-pr-parking-policy.acceptance.test.ts + reviewQueue.test.ts + reviewQueueView.test.ts
    - OK no banner below threshold (< 5 dormant PRs) → 238-dormant-pr-parking-policy.acceptance.test.ts + reviewQueue.test.ts
    - OK bulk park by author (12 PRs, 0 platform calls, reversible) → 238-dormant-pr-parking-policy.acceptance.test.ts + parkMergeRequests.usecase.test.ts
    - OK polite batch close (comment + close, branches untouched) → 238-dormant-pr-parking-policy.acceptance.test.ts + closeDormantMergeRequests.usecase.test.ts + reviewRequestClose.cli.test.ts + dormantCloseModal.test.ts
    - OK partial close failure (keeps failed in Dormantes + exact French error) → 238-dormant-pr-parking-policy.acceptance.test.ts + closeDormantMergeRequests.usecase.test.ts + dormantPolicy.routes.test.ts
    - OK team dormant jump (@thomas 12 dormantes → Reviews / Dormantes filtered) → 238-dormant-pr-parking-policy.acceptance.test.ts + teamView.test.ts
```
