# Review queue — report

Spec: `docs/specs/248-frontend-review-queue.md` (implemented). Plan: `docs/plans/248-frontend-review-queue.plan.md`.

## Delivered

- Module `src/frontend/modules/reviewQueue/` plugged into `main/slots/reviewQueue.slot.main.ts`: the live review banners (`#live-reviews`), the review queue (`#review-queue`), the completed reviews (`#completed-reviews-section`), the cancel, mark-as-merged and polite dormant close modals, the queue keyboard.
- Translations `reviewQueue.translations.ts`: the legacy `queue.*` keys as `reviewQueue.*`, the `live.*`, `dormantClose.*` keys and the index keys of these blocks as `reviewQueue.<legacy key>`, same texts. The French-only legacy messages (pending review toasts, dormant close errors) keep their French text in both languages.
- Legacy modules untouched (`index.html` still uses them; lot 254 deletes them).

## Verification

- `yarn verify`: typecheck (3 programs) + lint (0 errors) + format + **771 test files / 6223 tests passed** (base: 761 / 6121 before this lot's tests).
- `yarn build`: green (`assets/app-<hash>.js` 187 kB, 50 kB gzip).
- Coverage of the new code (frontend tests): 95.9 % statements, 84.6 % branches, 98.3 % functions, 98.0 % lines.
- Acceptance test `src/tests/acceptance/frontend/248-frontend-review-queue.acceptance.test.ts`: 21 scenarios through the real `composeReviewQueue` with `FakeHttpServer`, `FakeRealtimeClient`, `ManualScheduler` and Node fakes of the page.
- Not verified in a real browser session (no browser available to the lot).

## Parity checklist

| Legacy behavior | Where now |
|-----------------|-----------|
| `/api/mr-tracking` on project load, on realtime `state`, every 30 s; cleared on the overview; previous data kept when refused | `ReviewQueueController.refreshTracking` + `LoadTrackingUseCase` |
| `/api/pending-reviews` at start, every 30 s, on `pending-changed`; `/api/size-blocks` at start and every 5 s, no re-render when unchanged | `ReviewQueueController` |
| Project aliases (remote slug + tracked `project`), jobs / pending / size blocks of the project only | `projectAliases.ts`, `queueRows.ts` |
| Seven lanes, dormant threshold, parked, SLA (ok / warn / breach, excluded lanes), reasons, outcome, authors | `queueRows.ts`, `reviewQueueModel.ts`, `shared/reviewSla` |
| Toolbar (search, author, sort, density `review-flow-queue-density`, sync), breach toggle, pagination 18 / 11, bulk bar, concentration banners, two-step nudge (6 s) | `reviewQueue.presenter.ts`, `queueSession.ts`, `ReviewQueueController` |
| Toolbar not re-rendered while the search has the focus; slots patched one by one | `ReviewQueueController.render` |
| Follow-up (alert on failure), nudge, park (undo toast 6 s), unpark, sync (button disabled + icon spinning), pending confirm / dismiss, force launch, approve sparks | use cases + `QueueNoticePresenter` |
| Cancel and mark-as-merged modals (`hidden` / `visible`, 200 ms), dormant close `<dialog>` (default comment per language, empty comment refused, `Closing…`) | `QueueModalsController` |
| Live banners (running first, steps, tribunal for reviews, cancel), elapsed updated in place every second | `LiveReviewsController` |
| Merged / closed list, review files (collapsible after 5, accordion with markdown, delete after confirm), count | `CompletedReviewsController` |
| Keyboard `j` `k` `x` `Enter` `/` `Escape`, ignored in fields, modals, with modifiers, outside the queue of a project | `queueKeyboard.ts`, `QueueKeyboardController` |
| Session metrics: `trackPriorityItems` on every tracking load (now-lane ranking with the project quality threshold), `trackAction` like legacy | `ReviewQueueController`, `shared/pullRequest/nowLanePriority.ts` |
| Loading sources `mrTracking`, `reviewFiles`; queue badge | controllers + shell ports |

## Seam for lot 249 (PR detail panel)

New file `src/frontend/shared/shell/pullRequestDetail.ts`, new entry `ShellPorts.intents.openPullRequestDetail: IntentChannel<PullRequestDetailRequest>` (`shared/shell/viewSlot.ts`), instantiated in `mountAppShell` (`main/appShell.main.ts`). The queue `request`s it; nothing subscribes yet.

```ts
type PullRequestDetailRequest =
  | {
      reason: 'select' | 'explain' | 'refresh';
      projectPath: string | null;              // the loaded project (legacy currentProjectPath)
      row: PullRequestRow;                     // shared/pullRequest/pullRequestRow.ts
      pageRowIds: readonly string[];           // visible page, in order (drawer step buttons)
      trackedMergeRequest: Readonly<Record<string, unknown>> | null; // raw /api/mr-tracking record, unvalidated
    }
  | { reason: 'clear' };
```

- `select`: row title click or `Enter` (legacy `selectMergeRequest`: open the drawer on the `pr` tab).
- `explain`: row Explain button (legacy `explainMergeRequest`: same + request the brief). Only for a known row of a loaded project.
- `refresh`: the selected row changed (published only when the row or the page ids changed); update the panel if it shows this row, never open the drawer.
- `clear`: the selection is gone (project switch, overview, merged, row left the queue).
- `PullRequestRow` carries everything `buildPrDetailModel` read from the legacy row (`lane`, `prefix`, `subject`, `scope`, `url`, `author`, `idleDays`, `sla`, `outcome`, `threads`, `jobId`…). Reuse `shared/reviewSla` (detail progress card), `shared/pullRequest/idleAge.ts` (`panel.lastActivity`) and `parseConventionalTitle`; word them with lot 249's own keys (no duplicate key allowed).

What lot 249 still has to wire (not possible through one seam):

1. **Mark as merged**: the panel button opens `#mark-merged-modal`, owned here. `composeReviewQueue(...)` returns `promptMarkMerged(mrId, mrNumber)` (tested); 249 adds a channel (e.g. `intents.markMergeRequestMerged`) and subscribes it in `reviewQueue.slot.main.ts`.
2. **Panel actions shared with the queue** (`followup`, `park`, `unpark`, `open-tribunal`, `toggle-auto-followup`, `open-history`): legacy handled them with the same document-level handler. 249 renders them in `#side-panel` and must handle them itself (or ask the queue through a new channel); after park / unpark / follow-up the queue reloads on the next realtime `state`.
3. **Explain busy state**: the row Explain button showed a spinner while the brief loaded (`briefStatusById`). The brief state belongs to 249; the queue always renders the idle button. 249 can expose a `ReadableValue` of brief statuses for the queue to read.
4. **Drawer step buttons** (`drawer-step`): use `pageRowIds` of the last request.

## Deviations

- One extra `GET /api/repositories` per opened project: legacy read the remote URL from the page's repository list; the shell `Repository` port has no `remoteUrl` and lot 252 constructs repositories, so the queue reads it itself (same endpoint).
- Cancel and mark-as-merged no longer refresh `/api/status` at once (legacy `fetchStatus()`): no shell port for it; the shell's 5 s poll and the realtime `state` refresh the jobs.
- The modal `visible` class is added on the next scheduler tick instead of `requestAnimationFrame`.
- The row Explain button has no busy state (see seam, point 3); `explain` no longer tracks an `other` action (it was tracked when the brief was requested, which is lot 249's).
- Expanding the review files shows `Show less` at once (legacy swapped only the icon until the next render).
- The completed count is recomputed on every render (legacy kept a stale count when the review files became empty).
- `focusReviewQueue` applies only its non-null fields on top of the current filters (`lane: null` keeps the lane). Legacy `showMemberQueue` defaulted the lane to `approve`: lot 250 must send `lane: 'approve'` for `filter-member` without a lane.
- `park-author` from the queue banner does not close the developer sheet (lot 250's; the sheet covers the queue, so it is not open when the banner is clicked).

## Legacy bugs noticed (kept)

- A refused follow-up without `error` alerts `Error triggering followup: undefined` (same for the sync toast).
- The 30 s review files refresh closes an open review accordion.
- Reopening a confirmation modal within 200 ms of closing it lets the pending hide timer hide it.
- A review report answered without `content` threw in legacy; it now renders an empty report.

## Shared pieces added to `src/frontend/shared/`

| Path | Purpose |
|------|---------|
| `reviewSla/reviewSla.ts` | SLA config normalisation, evaluation, durations, urgency order (lot 252 must not depend on it) |
| `pullRequest/pullRequestRow.ts` | queue lanes and the row read-model shared with lot 249 |
| `pullRequest/conventionalTitle.ts` | `parseConventionalTitle` |
| `pullRequest/idleAge.ts` | `idleAgeOf` (legacy `formatIdleAge` classification), `DORMANT_AFTER_DAYS` |
| `pullRequest/nowLanePriority.ts` | now-lane urgency ranking (legacy `priority.js`) |
| `quality/reviewOutcome.ts` | latest verdict + grade of a tracked merge request |
| `format/markdown.ts` | review report markdown (legacy `markdownToHtml`) |
| `browser/browserDialogs.ts` | `alert` / `confirm` port + window adapter |
| `browser/sparkEffects.ts` | success sparks port + browser adapter |
| `shell/pullRequestDetail.ts` | the seam for lot 249 |

Foundation / shared files edited (additive): `shared/shell/viewSlot.ts`, `main/appShell.main.ts`, `app.html` (own block), `tests/builders/frontend/reviewJobPayload.builder.ts` (`withAgents`).

## What later lots must know

- 249: see "Seam for lot 249"; translation keys must not reuse `reviewQueue.*`.
- 250: `focusReviewQueue` semantics above; `park-author` / `open-close-dormant` in the developer sheet need their own handling or a channel to the queue.
- 251: legacy purge (`/api/reviews/cleanup`) refreshed the review files at once; the queue now refreshes them every 30 s only.
- 252: the SLA config is read from `/api/mr-tracking` (`reviewSla`), not from the settings; a settings save (`origin: 'saved'`) reloads nothing, like legacy.
- 254: delete `reviewQueue.js`, `reviewQueueView.js`, `queueKeyboard.js`, `priority.js`, `reviewSla.js`, `liveReviews.js`, `dormantCloseModal.js`, `sizeBlockPanel.js` and their tests; `collapsibleList.js` is ported here only for the review files.
