# Team view on the frontend Clean Architecture

## Status: implemented

## Context

Lot 250 of the dashboard migration (`docs/plans/244-frontend-clean-architecture-migration.plan.md`), plugged into the app shell of lot 247 through `src/frontend/main/slots/team.slot.main.ts` (contract: `docs/plans/247-frontend-app-shell.plan.md`). The legacy team view of `src/dashboard/index.html` is driven by its inline script (`fetchTeamInsights`, `renderTeamView`, `renderTeamTitle`, pattern actions, pairings, action plan export, the `backfill-complete` refresh, `fetchProjectStats`) and by `teamView.js` + `teamIntelligence.js` (SPEC-240 blameless team intelligence). This lot rebuilds it as the `teamIntelligence` module with zero functional change. It reads `/api/team-intelligence?path=…` and `/api/stats?path=…`, sends `PUT /api/team-intelligence/pairings` and `POST /api/team-intelligence/actions/apply`, and listens to the realtime `backfill-complete` message; the server is untouched.

Unreachable legacy code is not ported (zero functional change means zero reachable change): since SPEC-240 nothing renders `data-action="open-developer"`, `regenerate-analysis` or `export-report`, the legacy tests assert their absence, and `/api/team-intelligence` carries neither `developers` nor `aiInsights`. So the developer sheet (`developerSheet.js`, `sharedViewHelpers.js`, radar and grade trend charts), the AI insights generation (`/api/insights/generate`), the printable insights report (`insightsReport.js`), the team analysis toggle and the `backfill-progress` badge (`#backfill-progress` does not exist on the index page) never run. The `#dev-sheet` markup stays in `app.html` untouched; lot 254 deletes it with the legacy modules.

The queue rows the view counts (legacy `lastQueueModel.allRows`) belong to lot 248: they reach this view through a new shell port `reviewQueueRows` (lane, author, SLA state of every row; `[]` on the overview), published by the queue and read here.

## Rules

### Header

- the title is `Team intelligence` on the overview and `Team intelligence — {project}` on a project, where `{project}` is the repository name of the selected path, else the last segment of the path
- the subtitle is `Collective data, no individual scoring: where the flow stalls, why, and what to fix this week.`; the stats button label is `Project statistics`
- the stats button is disabled (`disabled`, `aria-disabled="true"`) until a project config is loaded, enabled (`aria-disabled="false"`) once loaded, disabled again on the overview
- clicking it navigates to `/stats?path={encoded path of the loaded project}`

### Loading the team intelligence

- before any project, the content is `No review data yet. Reviews will appear here once the first review is completed.` (`#i18n-empty-team`)
- when a project config is loaded (tab opened), every 30 s while a project is loaded, and on the realtime `backfill-complete` message: `/api/stats?path=…` is fetched first (data loading source `stats`, its answer is not used on this page), then `/api/team-intelligence?path=…`
- while nothing was loaded yet, the content shows `Loading team insights...` with a spinning `loader-circle` icon
- a failed request (network, non-JSON answer, malformed entry) shows `No review data yet. …` as an empty state; the last loaded intelligence comes back at the next render
- the payload is read leniently like legacy: a missing list is empty, a missing cycle time has not enough data, a missing review load is empty, a contributor's missing fields default to no domain, 0 reviews, not overloaded, no silo, no pairing offer
- on the overview the intelligence is forgotten, the tab resets to `flow` and the content shows `No review data yet. …` in a card
- the nav badge of the team view is the number of defect patterns of the last loaded intelligence, 0 on the overview
- the view renders again when the team view is shown, when the queue rows change while it is shown, when data arrives, and on a language change

### Flow & Bottlenecks tab (default)

- toolbar: two tabs `Flow & Bottlenecks` / `Support & Load` (the active one has `active` and `aria-selected="true"`, its panel is shown, the other `hidden`) and `Export action plan`
- cycle time without enough data: `Not enough completed pull requests in the last 30 days to analyze cycle time`; otherwise heading `Where the team loses time (average cycle: {hours}h · SLA target: {target}h)`, a stacked bar (one segment per phase, width = share), one card per phase `{n}. {phase}` with ` (Bottleneck #1)` and `is-bottleneck` on the primary bottleneck, `{hours}h · {share}%` and its hint, and `Handle the {count} PR(s) out of SLA →` where count = queue rows breaching their SLA outside the dormant and parked lanes
- defect patterns: `No recurring blocking pattern detected over the last 30 days.` when none; otherwise `{sum of occurrences} blocking issues analysed` and one card per pattern: title (translated from its server key), `{occurrences} · {share}%`, `+{rounds} fix round(s) avg`, one scope button per affected scope, the trend (`↑ Rising`, `→ Stable`, `↓ Falling`), the action (`Applied` when applied; `Set project budget to {lines} lines` for a budget action; the snippet action label otherwise) and `See the PRs →` on the first scope
- knowledge silos: `No bus-factor-1 knowledge silo detected on active scopes.` when none; otherwise per silo the scope, `Bus factor {n}` (n + 1 when a pairing is active; `is-risk`/`is-warn` without pairing, `is-ok` with it), `@{reviewer} covers {share}% of {count} reviews`, and `Active co-reviewer: @{x}` (unpair) or `Pair @{x}` (when a co-reviewer is suggested) or nothing
- review load: `Team median: {median} reviews` when reviewers exist, otherwise `No reviews completed in the last 7 days.`; one bar per reviewer, width = max(4, round(reviews / max × 100))%, `{count} reviews` (` · overloaded` and `is-overloaded` when overloaded); when dormant rows exist: `{count} dormant PR(s)` and `Clean up dormant PRs →`

### Support & Load tab

- one card per contributor: initials avatar, `@{name}`, `{count} reviews (7d)` (`is-warn` when overloaded), active domains as scope buttons or `General repository`, four counters from the queue rows of that author: `{n} to fix`, `{n} to approve`, `{n} over SLA` (`is-danger` when > 0), `{n} dormant` (`is-warn` when > 0), and the support tip
- the card is `is-flagged` when the contributor is overloaded or has 10+ dormant pull requests
- support tip, first match: overloaded → rebalance; primary silo scope → pair on that scope; over-SLA rows → unblock them; dormant rows → triage them; suggested co-reviewer scope → offer to co-review; else balanced flow

### Jumps to the review queue (intent `focusReviewQueue`)

- a contributor lane counter → `{ author, lane, slaBreachOnly: false, search: null }`
- a contributor `over SLA` counter → `{ author, lane: null, slaBreachOnly: true, search: null }`
- `Handle the … PR(s) out of SLA →` → `{ author: null, lane: null, slaBreachOnly: true, search: null }`
- `Clean up dormant PRs →` → `{ author: null, lane: 'dormant', slaBreachOnly: false, search: null }`
- a scope button or `See the PRs →` → `{ author: null, lane: null, slaBreachOnly: false, search: scope }`

### Actions

- pairing button → `PUT /api/team-intelligence/pairings` `{ path, scope, coReviewer }` (`null` to unpair); reload on success, silent on failure
- budget button → `POST /api/team-intelligence/actions/apply` `{ path, patternId, actionType: 'config-budget', maxDiffLines }`; success → toast `Applied` and reload; refusal → error toast with the server error (`Error` when none); network failure is silent
- snippet button → the `#pattern-action-modal` dialog opens with the pattern title, `Target file: {path}`, the escaped snippet, `Copy` and `Apply to repository`; `×` closes it
- `Copy` writes the snippet to the clipboard and toasts `Brief copied to the clipboard` (legacy text)
- `Apply to repository` → `POST …/actions/apply` `{ path, patternId, actionType: 'snippet', targetRelativePath, content }`; success → dialog closed, toast `Applied`, reload; refusal → error toast
- `Export action plan` → the Markdown action plan is copied to the clipboard (failure ignored), downloaded as `team-action-plan.md`, and `Action plan copied and downloaded` is toasted

### Action plan (Markdown)

- `# Export action plan`, `- Project: \`{path}\``, then sections cycle time (average + one line per phase, bottleneck in bold, or the empty text), defect patterns (title, occurrences, share, scopes, action label, `(Applied)`), knowledge silos (scope, raw bus factor, primary reviewer, pairing or `-`), review load (overloaded reviewers or the median), and the dormant callout when dormant rows exist

## Scenarios

- no project: {shell starts on the overview} → content `No review data yet. …`, stats button disabled, title `Team intelligence`
- open project: {project `/repos/api` named `api` loaded} → GET `/api/stats?path=%2Frepos%2Fapi` (loading `stats` started and finished) then GET `/api/team-intelligence?path=%2Frepos%2Fapi` + title `Team intelligence — api` + stats button enabled + badge `team` = defect pattern count
- loading: {team intelligence pending} → `Loading team insights...` with a spinning icon
- failure: {team intelligence request rejected} → empty state `No review data yet. …`
- french: {language fr} → `Flux & Blocages` tab active + `Goulot n°1`
- support tab: {click `Support & Load`} → support panel shown, counters `1 to fix`, `1 over SLA` for claire from the queue rows
- jump: {click claire's `1 to fix`} → intent `{ author: 'claire', lane: 'fix', slaBreachOnly: false, search: null }`
- scope: {click scope `checkout`} → intent `{ author: null, lane: null, slaBreachOnly: false, search: 'checkout' }`
- queue rows: {team view shown, queue publishes a dormant row} → `1 dormant PR(s)` appears
- pairing: {click `Pair @hugo` on `checkout`} → PUT `{ path: '/repos/api', scope: 'checkout', coReviewer: 'hugo' }` then reload
- budget: {click `Set project budget to 600 lines`, server accepts} → POST config-budget + toast `Applied` + reload
- budget refused: {server answers 422 `{ error: 'Budget invalide' }`} → error toast `Budget invalide`
- snippet: {click the checklist action, then `Apply to repository`} → dialog opened with the escaped snippet, POST snippet, dialog closed, toast `Applied`
- copy: {click `Copy`} → snippet in the clipboard + toast `Brief copied to the clipboard`
- export: {click `Export action plan`} → Markdown with `# Export action plan` copied + downloaded as `team-action-plan.md` + toast `Action plan copied and downloaded`
- stats: {click `Project statistics`} → navigate to `/stats?path=%2Frepos%2Fapi`
- poll: {30 s elapse} → stats and team intelligence fetched again
- backfill: {realtime `backfill-complete`} → stats and team intelligence fetched again
- overview: {back to the overview} → content `No review data yet. …` in a card, stats button disabled, badge `team` = 0

## Out of Scope

- the developer sheet, AI insights generation, printable insights report, team analysis toggle and `backfill-progress` badge (unreachable since SPEC-240, see Context)
- deleting `teamView.js`, `teamIntelligence.js`, `developerSheet.js`, `insightsReport.js`, `sharedViewHelpers.js`, `#dev-sheet` or the inline script (still used by `index.html`; lot 254)
- applying the `focusReviewQueue` request and publishing `reviewQueueRows` (lot 248)
- any server, route or presenter change; fixing the legacy behaviors listed in the report
