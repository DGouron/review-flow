# Plan — 249 PR detail panel, merge request sheet and Ember

Spec: `docs/specs/249-frontend-pr-panel-ember.md`. Shell contract: `docs/plans/247-frontend-app-shell.plan.md`.

## Module `src/frontend/modules/pullRequestDetail/`

| Layer | Files |
|-------|-------|
| entities | `sidePanelState.ts` (drawer, tab, selection, brief states as an immutable state + transitions), `pullRequestDetail.ts` (legacy `buildPrDetailModel` over the row and the raw tracked record), `pullRequestBrief.ts` (brief, brief state, legacy `readBriefResponse`), `mergeRequestSheet.ts` (validated tracked merge request, sheet type, lookup order), `mergeRequestTokenUsage.ts`, `emberConversation.ts` (stream events, answer fold, avatar state, retry, empty question), `emberFlame.ts` (legacy `emberAvatar.js` geometry and visuals), `pullRequestDetail.gateway.ts` (contracts) |
| use cases | `explainPullRequest.usecase.ts`, `askEmber.usecase.ts`, `mergeRequestSheet.usecase.ts` (open, token usage, approve), `toggleAutoFollowup.usecase.ts` |
| gateways | `pullRequestBrief.http.gateway.ts` (75 s budget through the scheduler), `mergeRequestTracking.http.gateway.ts` (tracking, token usage, approve, auto follow-up), `emberAnswer.http.gateway.ts` (SSE lines over the new streaming port) |
| presenters | `sidePanel`, `pullRequestDetail`, `pullRequestBrief`, `emberContext`, `emberConversation`, `emberFlame`, `mergeRequestSheet`, `mergeRequestCharts` (grade timeline + issues breakdown as `CanvasScene`), `pullRequestNotice` |
| views | `sidePanel.view.ts`, `pullRequestDetail.view.ts`, `emberChat.view.ts`, `mergeRequestSheet.view.ts` |
| controllers | `sidePanel.controller.ts` (drawer, tabs, detail, brief, actions, step, intents, navigation, project), `emberChat.controller.ts` (form, suggestions, retry, thread, status, context card), `emberAvatar.controller.ts` (animation-frame loop), `mergeRequestSheet.controller.ts` |

## Shared pieces

- `shared/stream/textStream.ts` + `shared/stream/fetchTextStream.ts`: a POST that streams the response body as text chunks (the foundation `HttpClient` buffers the body).
- `shared/shell/reviewQueueCommand.ts` + `ShellIntents.reviewQueueCommand`: drawer → queue (`followup`, `park`, `unpark`, `markMerged`, `stepSelection`, `selectCursorRow`, `reloadTracking`).
- `shared/shell/explainingPullRequests.ts` + `ShellPorts.explainingPullRequests`: ids whose brief is loading, read by the queue (busy Explain button).
- `shared/charts`: additive `save`, `restore`, `roundRect`, `clip`, `fillRect` commands (the issues breakdown clips its bar).

## Queue (lot 248) — additive only

- composition: subscribes `reviewQueueCommand` (`markMerged` → `promptMarkMerged`, the rest → `ReviewQueueController.runCommand`), passes `explainingPullRequests`.
- controller: `runCommand` (follow-up / park / unpark / step / cursor / reload), re-render on `explainingPullRequests`.
- presenter / view: Explain button busy state (`aria-busy`, `loader-circle` spinning).

## Order

Acceptance test RED → entities → use cases + presenters (slices) → views → gateways → controllers → composition + slot → acceptance GREEN → `yarn verify`, `yarn build`.
