# PR detail panel, merge request sheet and Ember — report

Spec: `docs/specs/249-frontend-pr-panel-ember.md` (implemented). Plan: `docs/plans/249-frontend-pr-panel-ember.plan.md`.

## Delivered

- Module `src/frontend/modules/pullRequestDetail/` plugged into `main/slots/prDetail.slot.main.ts`: the side drawer (`#side-panel`, `#side-drawer-overlay`, `#open-ember-drawer-btn`), the PR tab with the Explain brief, the Ember tab (context card, suggestions, streamed chat, flame avatar) and the merge request sheet (`#mr-sheet-content`).
- Translations `pullRequestDetail.translations.ts`: the legacy `panel.*`, `brief.*`, `ember.*`, `sheet.*`, `tokenUsage.*` keys and the few shared ones the drawer reads (`queue.age.*`, `queue.action.*`, `verdict.*`, `time.*`, `tribunal.cta`, …) prefixed `pullRequestDetail.`, generated from the legacy tables (same texts en/fr; no `reviewQueue.*` key reused).
- `app.html` unchanged: the drawer block had no inline handler.
- Legacy modules untouched (`index.html` still uses them; lot 254 deletes them).

## Verification

- `yarn verify` (after merging lot 259 from master and the review fixes): typecheck (3 programs) + lint (0 errors) + format + **854 test files / 6898 tests passed**.
- `yarn build`: green (`dist/dashboard/assets/app-<hash>.js` 454 kB, 124 kB gzip).
- Coverage of the new code (`modules/pullRequestDetail`, `shared/stream`, `shared/format/markdown.ts`): 97.5 % statements, 91.6 % branches, 97.1 % functions, 98.5 % lines.
- Acceptance test `src/tests/acceptance/frontend/249-frontend-pr-panel-ember.acceptance.test.ts`: 24 scenarios (one `describe` per spec rule) through the real `composePullRequestDetail` with `FakeHttpServer`, a scripted `TextStreamClient`, `ManualScheduler`, `FakeAnimationFrames` and Node fakes of the page. Two mutations (final announce, queue-only selection) each failed one scenario.
- Honest note on the loop: the acceptance test was written after a first implementation pass, not RED first. The unit tests written afterwards caught one real defect (a brief without `areas` was rejected as malformed), fixed.
- Not verified in a real browser session (no browser available to the lot).

## Parity checklist

| Legacy behavior | Where now |
|-----------------|-----------|
| `renderSidePanel`: `is-open`, `aria-hidden`, overlay, tabs (`PR Detail` disabled without selection, `✦ Ember`), PR / Ember sections, labels | `SidePanelController.render` + `SidePanelPresenter` |
| `selectMergeRequest` / `explainMergeRequest` / re-render on every queue render / selection gone | `openPullRequestDetail` read by `PullRequestSelectionRealtimeGateway` (`select` / `explain` / `refresh` / `clear`) → `followDetailRequest` |
| Selection shown on the queue view only (`selectedQueueRow`) | `visibleSelection` |
| `open-ember` (cursor row selected on the queue), `close-drawer`, `close-detail`, `Escape`, `panel-tab`, `drawer-step` | `SidePanelController` (+ `reviewQueueCommand` for the cursor and the step) |
| `setActiveView('tribunal')` closes the drawer; `activateProjectTab` closes it and forgets the briefs | `navigation` / `projectSelection` subscriptions |
| `buildPrDetailModel` + `renderPrDetailHtml` + `renderSlaDetailProgress` | `buildPullRequestDetail`, `PullRequestDetailPresenter`, `pullRequestDetailView` |
| `requestBrief` (75 s), `readBriefResponse`, `renderBriefHtml`, `briefToText`, `digDeeperQuestion`, copy toast, dig into Ember, refresh, late answer after a project switch dropped, `trackUsefulAction('other')` | `ExplainPullRequestUseCase`, `PullRequestBriefHttpGateway`, `PullRequestBriefPresenter` |
| Row Explain spinner (`briefStatusById`) | `ExplainingPullRequestsPort` read by the queue (busy button) |
| `followup`, `park`, `unpark`, `mark-merged` buttons of the panel | `reviewQueueCommand` → the queue's own actions and modal |
| `open-tribunal`, `open-history`, `toggle-auto-followup` (alert on refusal) | `SidePanelController` |
| `buildEmberContext`, suggestions, `contextualQuestion`, `initEmberChat` (bubbles, typing dots, markdown answer, status, retry, field disabled / focused, scroll) | `EmberContextPresenter`, `EmberConversationPresenter`, `EmberChatController`, `AskEmberUseCase`, `EmberAnswerHttpGateway` |
| `emberAvatar.js` + `emberAvatarRenderer.js` (flame, states, glow, colour token with amber fallback, loop teardown) | `emberFlame.ts`, `EmberFlamePresenter`, `EmberAvatarController` |
| `openMrSheet`, `renderMrSheetContent`, `refreshMrSheetTokenUsage`, `renderMergeRequestTokenUsage`, `drawGradeTimeline`, `drawIssuesBreakdown` (next animation frame, device pixel ratio), `triggerFollowup`, `approveMr`, `onUsefulLinkAction` | `MergeRequestSheetController`, `MergeRequestSheetPresenter`, `MergeRequestChartsPresenter`, `MergeRequestTrackingHttpGateway` |
| Tribunal `open-history` → sheet | `openMergeRequestDetail` subscription |

## Cross-lot seams (all additive)

| Seam | Direction | Purpose |
|------|-----------|---------|
| `ShellIntents.reviewQueueCommand` (`shared/shell/reviewQueueCommand.ts`) | 249 → 248 | `followup`, `park`, `unpark`, `markMerged`, `stepSelection`, `selectCursorRow`, `reloadTracking` |
| `ShellPorts.explainingPullRequests` (`shared/shell/explainingPullRequests.ts`) | 249 → 248 | ids whose brief is loading |
| `intents.openPullRequestDetail` (248's) | 248 → 249 | consumed as is |
| `intents.openMergeRequestDetail` (253's) | 253 → 249 | consumed as is; kept separate from `openPullRequestDetail` (it carries only an id and opens the sheet, not the drawer), so the tribunal is unchanged |

Queue module changes (additive, no refactor): `reviewQueue.composition.ts` subscribes `reviewQueueCommand` (`markMerged` → `promptMarkMerged`, the rest → `ReviewQueueController.runCommand`) and passes `explainingPullRequests`; `ReviewQueueController.runCommand` + a re-render on `explainingPullRequests`; `ReviewQueueScreen.explainingIds`, `QueueRowInput.isExplaining`, the row `explain.isBusy` and its `aria-busy` / `loader-circle spinning` markup. `reviewQueue.slot.main.ts` unchanged (the ports spread carries the new one). Tests: `queueDetailCommands.test.ts` (new file).

## Deviations

| Topic | Legacy | Now | Why |
|-------|--------|-----|-----|
| Sheet data | read from the in-memory `mrDataStore` (last tracking load) | `GET /api/mr-tracking?path=` at each opening, same lookup order (pending fix → approval → parked, last wins); the sheet opens when it answers | the Tribunal request carries only an id and the queue's tracking is not shared |
| Brief timeout | `AbortController` aborts the fetch after 75 s | the 75 s timeout wins the race, the late answer is ignored, the request is not aborted | the foundation `HttpClient` has no abort |
| Brief rendering | PR body and brief slot patched separately | `#panel-pr` patched as one markup (identical result) | one view |
| `clear` | `panelTab = 'ember'` only after mark-as-merged and a member focus | every `clear` comes back to Ember (lot 259 sends `clear` for the member focus) | the seam does not say why; invisible unless the drawer then steps to a row |
| Approve from the sheet | removed the merge request from `pendingApproval` locally | the queue reloads its tracking (`reloadTracking`) | the tracking belongs to the queue |
| Inline handlers in the sheet | `onclick="closeMrSheet() / triggerFollowup() / approveMr() / onUsefulLinkAction()"` | `data-action="close-mr-sheet"` (shell), `sheet-followup`, `sheet-approve`, `sheet-open`; Ember suggestions carry `data-question` | no inline handler in `src/frontend` |
| Engine label on the overview | last loaded project config | the default (`Anthropic / sonnet-4`) | `projectSelection` carries no config on the overview |
| Token usage of a merge request without `project` | `project=undefined` | `project=null` | edge of malformed data |
| Markdown of Ember answers and review reports (**security fix**, review item 1) | only `&` `<` `>` escaped, link targets copied as they were | quotes escaped too, link targets through `sanitizeHttpUrl` (`javascript:`, `data:`, malformed → `#`), `rel="noopener noreferrer"` added | an LLM answer or a review report could inject an attribute or a `javascript:` link (XSS in the dashboard origin) |
| A count sent as text (`"3"`) in a tracked merge request | the panel counters showed 0 while the next step read 3; the sheet showed 0 | read as 3 everywhere (one parser) | review item 5: one consistent reading |
| Sheet opened twice quickly, or closed / replaced before its answer | (synchronous in legacy) | the latest request wins; closing a sheet (`close-mr-sheet`, `Escape`) or opening the logs cancels a pending opening; a project switch drops it | review item 2: the deviation above made the opening asynchronous |

## Legacy bugs noticed

Fixed deliberately (security): **XSS through `markdownToHtml`** — quotes were not escaped and link targets were not sanitized, so an Ember answer (prompt-injectable LLM output) or a review report could run script in the dashboard origin. Fixed in `shared/format/markdown.ts` (review item 1), also for the review reports of lot 248.

Kept:

- Markdown: the blockquote rule (`^> `) never matches because `>` is escaped first, so quotes render as `&gt; text`.

- Ember: an unreachable server leaves the answer bubble generating and the field disabled for good (the rejection of `connectEmberStream` is never handled).
- Ember: a non-2xx answer is read as a stream without `data:` lines: the bubble keeps its typing dots and ends `is-answered`.
- Ember: after an error event, a later non-empty answer overwrites the error message in the bubble while the bubble still ends `is-error`.
- Ember: bubble author labels (`You`, `✦ Ember`) are not re-translated on a language change.
- A refused automatic follow-up / approval without `error` alerts `…: undefined`.
- The approval question uses the project platform (`MR` / `PR`), not the merge request's.
- The sheet keeps English-only strings: `Review` / `Follow-up`, `Source`, `Target`, `Last review`, `N blocking, M warnings`, `Close`, and the canvas labels (`No data`, `No issues`, `Blocking: n`, …).

## Shared pieces added or edited

| Path | Purpose |
|------|---------|
| `shared/stream/textStream.ts` (new) | `TextStreamClient` port: POST JSON, read the body chunk by chunk |
| `shared/stream/fetchTextStream.ts` (new) | `FetchTextStreamClient` (`fetch` + `TextDecoder`), tested with real `Response` streams |
| `shared/shell/reviewQueueCommand.ts` (new) | drawer → queue commands |
| `shared/shell/explainingPullRequests.ts` (new) | port + channel of the loading briefs |
| `shared/shell/viewSlot.ts` (**edited, additive**) | `ShellIntents.reviewQueueCommand` (after `openMergeRequestDetail`), `ShellPorts.explainingPullRequests` |
| `main/appShell.main.ts` (**edited, additive**) | instantiates both |
| `shared/charts/canvasScene.ts`, `canvasSceneRecorder.ts`, `chartCanvas.ts` (**edited, additive**) | `save`, `restore`, `clip`, `roundRect`, `fillRect` commands (the issues breakdown clips a rounded bar) |
| tests: `stubs/frontend/recordingCanvas.stub.ts` (additive), `helpers/frontend/reviewQueuePage.ts` (new intent + port) | |

No foundation file edited. Test kit: builders `pullRequestRow`, `mergeRequestRecordPayload`, `pullRequestBriefPayload`, `mergeRequestTokenUsagePayload`; stubs `pullRequestDetail.stub.ts` (stream client, thread, field, section, glow canvas); helper `pullRequestDetailPage.ts`.

## What later lots must know

- **248 / 259**: merged with lot 259 (#519) without functional conflict (both sides kept). The queue now runs `reviewQueueCommand` and reads `explainingPullRequests`; keep both when reshaping the controller. `promptMarkMerged` is now used by the composition itself.
- **253**: `Open PR detail` works through `openMergeRequestDetail`; nothing to change.
- **254**: delete `prDetailPanel.js`, `prBrief.js`, `mrSheet.js`, `mergeRequestTokenUsage.js`, `emberContext.js`, `emberChat.js`, `emberAvatar.js`, `emberAvatarRenderer.js`, their tests in `src/tests/units/dashboard/modules/`, and the drawer / Ember / sheet parts of the inline script.
- `shared/stream` is the seam for any other streamed POST (the foundation `EventStreamClient` only covers GET `EventSource`).
- Lint warnings left in the new files (size limits, tracked debt like the rest of the repo): long presenter / controller methods, the translations file, `max-params` on the flame projection.

## Review fixes (PR #520 review, 7 important items)

| # | Finding | Fix | Commit |
|---|---------|-----|--------|
| 1 | XSS via Ember markdown | `markdownToHtml` escapes quotes, sanitizes link targets with `sanitizeHttpUrl`, adds `rel="noopener noreferrer"`; hostile-payload tests (`tests/units/frontend/shared/format/markdown.test.ts`) | `43ef472` |
| 2 | Sheet open race, threshold default in the controller | `OpenMergeRequestSheetUseCase`: latest request wins, `cancelPending()` on `close-mr-sheet` / `Escape` / `toggle-logs`, answer dropped after a project switch; `targetGradeOf` entity; `ActiveProject` port | `fbad228` |
| 3 | Untested queue presenter logic | `queueRow.presenter.test.ts`: approval link, SLA bar, excluded wait, busy Explain, `explainingIds` through `ReviewQueuePresenter` (mutation-checked: 5 tests fail) | `cb93c5f` |
| 4 | Pass-through explain use case | `ExplainPullRequestUseCase` owns eligibility, PR tab, cache policy, useful action, loading, stale drop and state writes behind `SidePanelStore` / `ActiveProject`; the controller makes one call | `fe5fae7` |
| 7 | Controller importing a presenter's loose function | `activeEngineOf` entity; presenters word it with `formatActiveEngineLabel` | `40f8bdf` |
| 5 | Untyped tracked record in entities, divergent second parser | `TrackedMergeRequest` type + one Zod schema (`trackedMergeRequest.schema.ts`) used by the HTTP gateway and by the new `PullRequestSelectionRealtimeGateway` | `3ddaffa` (+ lint follow-up in the report commit) |
| 6 | Ember presentation split between use case and controller | `EmberConversationPresenter` (bubbles, sanitized markdown answer, announces, final class, question context); the use case reports `errored` with each announce | `826fe8c` |

Each fix started with a failing test, except item 3 (tests over existing code, checked by mutation instead).
