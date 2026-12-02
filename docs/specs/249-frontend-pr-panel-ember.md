# Migrate the PR detail panel, the merge request sheet and Ember to the Clean Architecture frontend

## Status: implemented

## Context

Lot 249 of the dashboard migration (master plan `docs/plans/244-frontend-clean-architecture-migration.plan.md`, shell contract `docs/plans/247-frontend-app-shell.plan.md`). The side drawer of the dashboard (spec 230 / 239) shows the detail of the pull request selected in the review queue (verdict, counts, next step, actions, the "Explain" brief of spec 232) and Ember, the read-only project chat of spec 189 (context card, suggestions, streamed answers, the flame avatar). The merge request sheet (`#mr-sheet`) shows the history of one tracked merge request (key figures, token usage, grade timeline, issues breakdown, review history, details, follow-up / approve / open).

Today this is `prDetailPanel.js`, `prBrief.js`, `mrSheet.js`, `mergeRequestTokenUsage.js`, `emberContext.js`, `emberChat.js`, `emberAvatar.js`, `emberAvatarRenderer.js` and the matching parts of the inline script of `src/dashboard/index.html` (`selectMergeRequest`, `explainMergeRequest`, `renderSidePanel`, `openSideDrawer` / `closeSideDrawer`, `stepDrawerSelection`, `openMrSheet`, `toggleAutoFollowup`, `approveMr`, `initEmberChat`).

It is rebuilt as the `pullRequestDetail` module of `src/frontend`, plugged into the app shell through `src/frontend/main/slots/prDetail.slot.main.ts`, with **zero functional change**: same endpoints (`POST /api/mr-tracking/brief`, `GET /api/mr-tracking?path=`, `GET /api/token-usage/merge-request`, `POST /api/mr-tracking/auto-followup`, `POST /api/mr-tracking/approve`, `POST /api/ember/ask` streamed), same texts (en/fr), same DOM ids, classes and `data-action`s, same canvas drawings. It receives the queue selection through the `openPullRequestDetail` intent (lot 248) and the sheet requests through `openMergeRequestDetail` (lot 253); the actions the drawer shares with the queue (follow-up, park, unpark, mark as merged, drawer steps) go back to the queue through a new `reviewQueueCommand` intent, and the queue reads the Explain busy state through a new `explainingPullRequests` port. The legacy modules stay: `src/dashboard/index.html` is still the default page (lot 254 deletes them).

## Rules

### Drawer

- the drawer (`#side-panel`, `#side-drawer-overlay`) is closed at start; opening it adds `is-open`, sets `aria-hidden="false"` and shows the overlay; closing reverts them
- `Ember` in the header opens the drawer on the Ember tab; on the queue view without a selected pull request, the queue's cursor row becomes the selected pull request
- the close button, the overlay and `Escape` close the drawer
- showing the Tribunal view closes the drawer; choosing a project tab closes it and forgets every brief
- the drawer shows a selected pull request only on the queue view; elsewhere it shows Ember about the project
- the step buttons (`↑` / `↓`) ask the queue to select the previous / next row of its page (from the selected row, else from its cursor, clamped to the page edges); the drawer keeps its tab

### Selection from the queue

- `select` (row title, `Enter`): the row becomes the selected pull request, the drawer opens on its PR tab
- `explain` (row Explain button): same, and the brief is requested
- `refresh`: the selected pull request takes the new row data (or becomes that row); the drawer is neither opened nor closed
- `clear`: no pull request is selected anymore

### Tabs

- two tabs: `PR Detail` (disabled without a selected pull request) and `✦ Ember`; the PR tab is active only when chosen and a pull request is selected, otherwise the Ember tab is active and the Ember section is shown
- clicking a tab shows it

### PR detail

- the title is the reference (`!n` GitLab, `#n` GitHub) and the subject; the meta line shows the author (initials and name, or `Author unknown`), the scope chip, `Last activity <age>` except in the `review` lane, the branches `source → target` and `Review requested by <name>` of a tracked pull request
- the SLA card shows the target, the badge (`<percent>% · On track`, `<percent>% · Warning`, `<overrun> over SLA`) and the summary, for rows that carry an SLA
- the verdict card shows the grade (`—` without) and the verdict (`No verdict recorded yet` without), with `<reviews> review(s) · <followups> follow-up(s)`
- four counters: blocking findings, warnings, open threads, threads in total
- the next step depends on the lane: review → AI finishes, parked → unpark, dormant → nudge or park, fix → author pushes (manual follow-up when auto follow-up is off), approve → approve (decide on warnings first when warnings remain)
- actions: `Follow-up` for the fix lane and for the approve lane with warnings; for a tracked pull request `Unpark` (parked) or `Park` (not in review), `Mark as merged`, `History`; `3D Hearing` when the row has a job or is tracked; `Open on the platform`; the `Automatic follow-up` checkbox for a tracked pull request
- `Follow-up`, `Park`, `Unpark` and `Mark as merged` run the queue's own action (same requests, toasts and modal); `3D Hearing` opens the Tribunal on the row's job / number; `History` opens the merge request sheet; the checkbox posts `{ mrId, projectPath, enabled }` to `/api/mr-tracking/auto-followup` and alerts `Error changing auto follow-up: <error>` when refused (without the detail when the server cannot be reached)

### Explain (brief)

- at rest the panel offers `Explain this pull request` and its hint
- explaining posts `{ projectPath, mrNumber, refresh }` to `/api/mr-tracking/brief` (counted as a useful action), shows the reading skeleton, then the brief or the error; a ready or loading brief is not requested again (except `Regenerate`)
- a 404 says the pull request is not tracked, a 502 that the brief could not be written (both with the server message), another status that something went wrong, an incomplete brief that it came back incomplete, no answer that the server did not answer, 75 s without answer that Ember took too long; `Try again` explains again
- a brief answered after another project was opened is dropped
- the brief shows the engine label, the size (`+a / −d · f files` in the dashboard language), what it does, the problem, the risky parts, what to check, the areas, and `Dig deeper with Ember`, `Copy`, `Regenerate`
- `Copy` writes the brief as text to the clipboard and toasts `Brief copied to the clipboard`; `Dig deeper with Ember` opens the Ember tab and asks about the risky parts
- while a brief is loading, the queue row's Explain button is busy (spinner, `aria-busy`)

### Ember

- the context card reads `Context — <!n|#n>` with the subject and the scope in bold when a pull request is selected, otherwise `Context — <project name>` (`—` on the overview) with `Knows the reviews of this project`; it shows the engine label of the project
- suggestions: `Prod risks?` and `Summarize threads` with a selected pull request, otherwise the three project questions; clicking one asks it
- sending an empty question keeps the focus on the field and sends nothing
- asking shows the Ember tab, activates the conversation, clears the status, hides `Try again`, adds the question, empties and disables the field, adds a generating answer with the typing dots
- the question sent to `POST /api/ember/ask` is prefixed with `About pull request <ref> "<subject>":` when a pull request is selected
- streamed `chunk` events append to the answer (rendered as markdown); `status` events drive the avatar (`working`, `idle`); an `error` event turns the avatar to error, announces the message (or `Ember is unavailable. Try again.`) in the answer and the status, and shows `Try again`
- a stream without body is an error announced as unavailable; a non-empty answer is announced when the stream ends; the answer ends answered or in error, the field is enabled and focused again
- `Try again` asks the last question again
- the flame avatar is animated in the Ember card from start, idle, working or error

### Merge request sheet

- `History` in the drawer and `Open PR detail` in the Tribunal open the sheet of a merge request tracked by the selected project (nothing happens for an unknown one)
- the sheet shows the reference and title, the assignee, the verdict with its grade against the project threshold, open threads, review duration, total issues, commits / additions / deletions of the latest diff, the token usage, the grade timeline, the issues breakdown, the review history (newest first) and the details
- the token usage is loaded from `/api/token-usage/merge-request?project=&mrNumber=`: one row per session (kind, role when any session has one, model, duration, context read from cache, cost), the total, the signals; `No session recorded for this pull request.` without session; `Loading error` when it fails
- the sheet opens (`open` on the sheet and its overlay, page scroll locked); the charts are drawn on the next animation frame; closing belongs to the shell
- `Run follow-up` runs the queue's follow-up; `Approve` (pending approval only) asks `Mark this <MR|PR> as approved?`, posts to `/api/mr-tracking/approve`, reloads the queue on success and alerts on refusal; `Open` counts a useful action

## Scenarios

- select: {queue requests `select` on !42 "feat(api): add login"} → drawer open + PR tab active + title `!42 add login`
- refresh keeps drawer closed: {drawer closed, queue requests `refresh` on !42} → drawer closed + Ember card titled `Context — !42`
- clear: {!42 selected, queue requests `clear`} → PR tab disabled + Ember section shown
- other view: {!42 selected, Team view shown} → Ember card titled `Context — api`
- tribunal closes: {drawer open, Tribunal view shown} → drawer closed
- project switch: {drawer open with a ready brief, another project chosen} → drawer closed + brief forgotten
- escape: {drawer open, `Escape`} → drawer closed
- open Ember on cursor: {queue view, no selection, `Ember` clicked} → drawer open on Ember + queue asked to select its cursor row
- step: {drawer open, `↓` clicked} → queue asked to step selection by 1
- explain: {queue requests `explain` on !42} → POST brief `{ projectPath, mrNumber: 42, refresh: false }` + skeleton + brief shown + queue Explain busy then idle
- brief not tracked: {brief answers 404 "unknown"} → `ReviewFlow does not track this pull request.` + `unknown` + `Try again`
- brief timeout: {no answer within 75 s} → `Ember took too long. Try again.`
- copy brief: {ready brief, `Copy` clicked} → clipboard holds the brief text + toast `Brief copied to the clipboard`
- dig deeper: {ready brief, `Dig deeper with Ember` clicked} → Ember tab + question about the risky parts sent
- park from panel: {tracked !42 in the fix lane, `Park` clicked} → queue asked to park !42
- mark merged from panel: {`Mark as merged` clicked} → queue asked to open its mark-as-merged modal for !42
- auto follow-up refused: {checkbox unchecked, server answers `{ success: false, error: "denied" }`} → alert `Error changing auto follow-up: denied`
- ask Ember: {question "Why?", !42 selected, stream `status working`, chunks "Hello", " world", `status idle`} → body `About pull request !42 "add login":\nWhy?` + answer `Hello world` answered + status `Hello world` + field enabled
- Ember error: {stream `error` "Quota exceeded"} → answer `Quota exceeded` in error + `Try again` shown
- empty question: {field blank, Send} → nothing posted
- open sheet from Tribunal: {Tribunal requests sheet of `gitlab-api-42`, tracked in pending approval} → sheet open + `Approve` shown + token usage table
- unknown sheet: {Tribunal requests an untracked id} → sheet stays closed
- approve: {`Approve` confirmed, server answers success} → POST approve + queue reloaded

## Out of Scope

- any visual or behavioral change, including the legacy bugs listed in the report
- the review queue rows, the live banners and the modals (lot 248)
- deleting the legacy modules (lot 254)
