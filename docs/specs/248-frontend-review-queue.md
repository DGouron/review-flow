# Review queue on the frontend foundation

## Status: implemented

## Context

The master plan (`docs/plans/244-frontend-clean-architecture-migration.plan.md`) migrates the dashboard to `src/frontend`, page by page. Lot 247 migrated the shell of the index page into the preview page `/dashboard/app.html` and left one view slot per wave-3 lot. This lot (248) fills the **review queue** slot (`src/frontend/main/slots/reviewQueue.slot.main.ts`): the live review banners, the review queue, the completed reviews, the cancel, mark-as-merged and dormant close modals, and the queue keyboard. The legacy `src/dashboard/index.html` stays the served index page, untouched, until lot 254.

Legacy sources: `src/dashboard/modules/reviewQueue.js`, `reviewQueueView.js`, `queueKeyboard.js`, `priority.js`, `reviewSla.js`, `liveReviews.js`, `dormantCloseModal.js`, `sizeBlockPanel.js`, the queue parts of the inline script of `src/dashboard/index.html` (MR tracking load and render, row actions, cancel and mark-merged modals, pending reviews, completed and recent reviews, queue keyboard, queue density) and the matching keys of `i18n.js` / `shellTranslations.js` / `tribunalTranslations.js`.

Zero functional change: same endpoints, same realtime messages, same texts (en/fr), same DOM ids and classes. Behaviors owned by another lot reach it through the shell ports (tribunal, PR detail panel).

## Rules

### Data loading

- an opened project (`loaded` with origin `opened`) loads `/api/mr-tracking?path=<path>` (loading source `mrTracking`) and `/api/reviews?path=<path>` (loading source `reviewFiles`); a settings save (origin `saved`) reloads nothing
- the overview clears the tracked merge requests, the dormant threshold (30 days) and the SLA (24 h, 75 %) and empties the selection; the queue and the completed reviews are hidden on the overview
- choosing a project (status `loading`) resets the selection, the cursor, the author filter, the search, the page, the breach filter and the checked rows, and keeps showing the previous data until the new project is loaded
- an answer without `success`, or an unreachable server, keeps the previous tracked merge requests
- `/api/pending-reviews` is loaded at start, on every realtime `pending-changed` and every 30 s; `/api/size-blocks` at start and every 5 s (no re-render when unchanged); the tracked merge requests and the review files every 30 s; a realtime `state` reloads the tracked merge requests
- the project aliases are the slug of the project remote (`/api/repositories` `remoteUrl`, https or ssh) plus the `project` of every tracked merge request; only the jobs and pending reviews of these aliases, and the size blocks of the project path, belong to the queue
- every load of the tracked merge requests reports the now-lane priority (`trackPriorityItems`): the pending fixes ranked by urgency (open threads × 12 + quality gap to the project threshold × 6 + age, capped), the first one as now-lane item

### Lanes and rows

- the lanes are, in order, `approve`, `fix`, `pending`, `oversized`, `review`, `dormant`, `parked`; each tab shows its label, its actor and its count; the active tab carries `is-active` and `aria-current="page"`
- a tracked merge request goes to `approve` or `fix` (its server list), to `parked` when parked, to `dormant` when idle for more than the dormant threshold; a pending review goes to `pending`; a size block to `oversized`; an active job to `review` (running first); a merge request handled by a job or a pending review appears only there; a blocked one only in `oversized`
- the last activity is the latest of creation, push, review and approval; the idle days count from it
- the active lanes (`approve`, `fix`, `pending`, `oversized`, `review`) carry an SLA (ok / warn / breach) from the project SLA config; dormant and parked rows show `Hors SLA · <wait>`
- the row shows the grade (a spinner for a running review), the number with its platform prefix (`!` GitLab, `#` GitHub), the conventional subject, the breaking chip, the scope chip, the author, the reason, the thread count `open/total` and the SLA indicator, and its actions
- the row actions follow the lane: approve link (GitHub to `/files`), follow-up, confirm / dismiss of a pending review, force launch, tribunal + cancel of a review, unpark, nudge (two-step) + park; every row but a pending one has an Explain button and an external link

### Triage

- the toolbar holds the search (number, `!`/`#` number, subject, title, scope), the author filter (`Everyone (N)` + one option per author with its count), the sort (`sla-urgency`, `oldest`, `newest`), the density toggle and the thread synchronisation; the toolbar is not re-rendered while the search has the focus
- the breach toggle of the active lane filters breached rows and counts the breached rows of the lane
- the density (`compact` 18 rows, `comfortable` 11 rows) is remembered in `review-flow-queue-density`; changing lane, author, search, sort or density goes back to page 1
- rows can be checked (not in `review` and `pending`); the bulk bar acts on the checked rows of the lane (follow-up, park, nudge, unpark, close on platform) and can clear the selection
- the dormant lane shows a concentration banner per author with 5 dormant merge requests or more (filter, park all, close on platform) and a two-step `nudge all`
- an armed nudge disarms after 6 s or on lane change

### Actions

- follow-up, nudge, park (with an undo toast of 6 s), unpark, thread synchronisation, force launch, pending confirm and dismiss, cancel, mark as merged and polite dormant close call the legacy endpoints with the legacy bodies and show the legacy toasts; a failed follow-up shows the legacy alert
- each action is tracked in the session metrics as legacy (`followup`, `approve`, `cancelReview`, `syncThreads`, one `park` per parked merge request, `other`)
- the cancel modal (`#cancel-modal`) and the mark-as-merged modal (`#mark-merged-modal`) open with their title, close on `Go back` or a click on the overlay, and confirm the action
- the dormant close modal (`#dormant-close-modal`) lists the author (or `multiple authors`), the count and the repository, pre-fills the polite comment in the reader's language, refuses an empty comment and closes the merge requests on the platform

### Live reviews and completed reviews

- one live banner per active job of the project-agnostic job feed (running first): kind and project, number and subject linked to the merge request, the agent steps, the elapsed time refreshed every second, a tribunal button for a review and a cancel button
- the completed section lists the merged and closed merge requests (badge, number, title) then the review files (collapsible after 5, accordion loading the markdown content, delete after confirmation); its count is the merged + closed + review files

### Shell integration

- the queue badge (and the project switcher count) is the number of rows of every lane after the author filter and the search; 0 on the overview
- a `focusReviewQueue` intent applies its author, lane and breach filter, goes back to page 1 and shows the queue view
- a tribunal button requests `openTribunal` with the job id and the number
- selecting a row (click or `Enter`) or asking to explain it requests `openPullRequestDetail` with the row and the tracked merge request (lot 249 renders the panel)
- the keyboard (`j`/`k` cursor, `x` check, `Enter` details, `/` search, `Escape` blurs the focused input) acts only on the queue view of a project, outside inputs, modals and modifier keys
- the texts are re-rendered on a language switch

## Scenarios

- lanes: {tracked pending fix !12, pending approval !13, running job !14} → tab counts approve 1 / fix 1 / review 1 + badge queue 3
- dormant: {pending approval idle 45 days, threshold 30} → lane `dormant` + `Excluded from SLA · 2 mo`
- overview: {overview selected} → queue hidden + completed hidden + badge queue 0
- search: {search "round"} → rows whose subject contains "round" + page 1
- density: {density toggled} → 11 rows per page + `review-flow-queue-density` = `comfortable`
- breach toggle: {approve lane with 1 breached row, toggle on} → only that row + `aria-pressed="true"`
- park: {park !12 succeeds} → POST `/api/mr-tracking/park` + toast `1 pull request(s) parked locally` with `Undo` (6 s) + session action `park`
- follow-up failure: {followup answers error "boom"} → alert `Error triggering followup: boom`
- nudge two-step: {click nudge once} → button reads `Confirm the nudge`; {click again} → POST `/api/mr-tracking/nudge`
- cancel: {click cancel of job !14, confirm} → POST `/api/reviews/cancel/<jobId>` + toast `Review cancelled`
- dormant close: {submit empty comment} → error `Le commentaire de fermeture est obligatoire` + no request
- pending: {realtime `pending-changed`} → GET `/api/pending-reviews`
- intent: {focusReviewQueue author alice lane fix} → author filter alice + lane fix + view `queue`
- tribunal: {click tribunal of job !14} → `openTribunal` requested with that job id
- details: {press `Enter` on the cursor row} → `openPullRequestDetail` requested with that row
- live: {running job started 2 min ago} → banner elapsed `2 min 0 s`, then `2 min 1 s` a second later
- completed: {2 merged, 1 closed, 3 review files} → count `(6)`

## Out of Scope

- the PR detail side panel, the brief and Ember (lot 249) — this lot only requests `openPullRequestDetail`
- the developer sheet and team filters (lot 250) — this lot only subscribes to `focusReviewQueue`
- any change of the legacy page `src/dashboard/index.html` and its modules (lot 254 deletes them)
