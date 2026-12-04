# Dashboard app shell on the frontend foundation

## Status: implemented

## Context

The master plan (`docs/plans/244-frontend-clean-architecture-migration.plan.md`) migrates the dashboard to `src/frontend`, page by page. The index page is the last one, split in lots: this lot (247) migrates its **shell** — the frame every view lives in — into the preview page `/dashboard/app.html` (`src/frontend/app.html`, `src/frontend/main/app.main.ts`). The legacy `src/dashboard/index.html` stays the served index page, untouched, until lot 254.

Legacy sources: the shell markup and inline script of `src/dashboard/index.html` (header, view navigation, project switcher, health, capacity, footer, toasts, logs, loading, WebSocket lifecycle) and the modules `tabBar.js`, `viewNavigation.js`, `shellPreferences.js`, `healthPill.js`, `headerCapacityBadge.js`, `versionUpdate.js`, `loading.js`, `notifications.js`, `desktopNotifications.js`, `sessionMetrics.js`, `shellTranslations.js` (shell keys), `microInteractions.js`, `aiProviderCatalog.js` (engine label).

The shell also defines **how the views of wave 3 plug into it** (lots 248 to 253): one view slot per migrated view, registered now with a placeholder, and the shell ports each slot receives.

## Rules

### Page frame

- the preview page carries the legacy index markup: same ids, classes and structure for the header, the view containers, the side panel, the sheets, the modals, the toast region and the footer, so `styles.css` and `shell.css` apply unchanged; inline `on…=` handlers are removed (their behavior moves to `data-action` handlers)
- every button of the page gets the legacy ripple on pointer down unless the reader prefers reduced motion
- Lucide icons (`vendor/lucide-local.js`) are refreshed after each shell render that adds `data-lucide` icons

### View navigation

- the views are, in order, `queue`, `tribunal`, `team`, `worktrees`, `monitoring`; the navigation shows one button per view labelled `shell.view.<view>`, the active one with `is-active` and `aria-current="page"`
- the active view is remembered in `review-flow-active-view`; an unknown or missing value opens `queue`
- showing a view hides every other `.view` container, scrolls to the top and re-renders the navigation
- a view badge shows a positive count (`queue`, `team`, `worktrees`); the tribunal shows a live dot and a `LIVE` pill when a hearing is live; the counts are published by the view lots
- the project switcher count shows the queue count and is hidden on the overview

### Project selection

- at start the shell fetches `/api/repositories`; the setup link is hidden as soon as one repository exists
- the persisted tab (`review-flow-active-tab`) reopens its project when it is still a known repository; otherwise the overview opens
- the project switcher lists the overview tab (`shell.project.all`) then one tab per repository (name, `data-enabled`, SLA counts with `is-breach` when breached); the active tab carries `is-active` and `aria-selected="true"`
- choosing a tab closes the switcher; choosing the overview persists `overview`, marks the body `overview-tab-active`, shows `#overview-section`, clears the project and the platform
- choosing a project persists its path as active tab, removes `overview-tab-active`, hides `#overview-section`, shows `Loading...` in the footer config status, hides the config info, then loads `/api/project-config?path=<path>`
- a loaded config stores the path in `review-flow-current-project`, shows the escaped path in the config status (`success`), shows the platform, the active engine (`<provider display name> / <model>`) and the skills in the config info, sets the header SLA badge to `<reviewSlaHours>h` (24 h by default) and re-checks the AI engine and the platform CLI
- a refused config shows its error in the config status (`error`); an unreachable server shows `Loading error`
- the switcher label is `shell.project.all` on the overview, else the repository name (or the last path segment)
- a settings save (lot 252) hands the saved config to the shell: the config info, the SLA badge and the AI engine check follow, the project data is not reloaded

### Shell preferences

- the language toggle shows `FR / EN` with the current language active; a click switches language, stores it in `review-flow-language`, posts it to `/api/settings/language` and re-renders every shell text
- at start the server language (`/api/settings`) wins over the stored one and is stored; without a server answer the stored language stays
- the page `lang` attribute follows the language
- the text size toggle cycles `normal` → `large` → `xlarge` (100 %, 115 %, 130 %), is stored in `review-flow-text-size` and sets `data-text-size` on the page
- the header buttons get their translated `aria-label` and `title` (`shell.logs`, `shell.costs`, `shell.settings`, `shell.project.switch`); the settings button reads `Settings` / `Paramètres`

### Popovers

- the health popover, the project switcher and the capacity popover open from their buttons; opening the health popover closes the switcher, opening the switcher closes the health popover, opening the capacity popover closes both others
- a click outside `.health`, `.project-switcher` and `.capacity-popover-wrap` closes every popover; `Escape` closes every popover

### System health

- the health pill folds the AI engine, the platform CLI, the real-time link, the worktrees and the version into one tone: error first, then checking, then warn, then ok; a polling real-time link never degrades the pill, an offline one does
- the AI engine is checked at start, after each loaded project (with `projectPath`) and on `Recheck`, through `/api/ai-engine/status`; an unavailable engine with a remediation shows the AI engine notice and its remediation command
- with a GitLab or GitHub project, the platform CLI is checked through `/api/gitlab/status` or `/api/github/status`; an unauthenticated CLI shows the login notice with the platform install and webhook instructions; without a project the platform line reads `Open a project to check it`
- the version line reads `v<current> · Up to date` or `v<current> · <latest> available`; the popover title shows `v<current>`
- the worktrees line stays neutral (legacy never feeds it)

### Real-time link and status

- the WebSocket opens once at start, retries 3 s after a close up to 10 times and pings every 30 s (foundation client)
- the status (`/api/status`) is fetched at start and every 5 s; a realtime `init` or `state` message replaces the active and recent reviews; a `progress` message updates the progress of its active review; `pong` is ignored
- the footer connection reads `WebSocket connected` (ok dot) while the socket is open, `Updated every 5 s` (warn dot) while polling, `Server unreachable` (error dot) when the socket is closed and the last status fetch failed
- the footer and the health popover show the running version from the status

### Version update

- without an update the popover offers `Check updates`; a check calls `/api/version/check`, refreshes the version, and toasts `Up to date` when there is no update, `Update failed` on error; the button reads `Checking...` while checking
- with an update the popover offers `Update to v<latest>`; an update posts `/api/version/update`:
  - `started`: the button reads `Restarting server...`, a toast says so, then after 3 s `/health` is polled every 2 s and the page reloads when it answers; polling stops after 60 s
  - `permission-denied`: the manual command panel toggles, with a copy button that copies the command and toasts `Command copied!`
  - `refused`: toasts the refusal wording; any other answer toasts its error or `Update failed`

### Capacity

- the header badge shows `running/total · queued` from `/api/overview` `headerCapacity` (running 0 of 2 before the first answer) and the queued count from the active reviews; a saturated capacity adds `header-capacity-badge--saturated` and the saturated title
- the badge pulses when the running or queued count changes
- the capacity popover lists the running reviews (`!` for GitLab ids, `#` otherwise, project, title) or `No AI review running right now.`, then `running/max running · queued queued`
- the capacity is fetched at start, on language change, when the overview opens and on each realtime `state` while the overview is open

### Notifications

- a toast replaces the previous one, shows a check icon (an alert icon for errors), lasts 3.2 s by default and may carry one action button that dismisses it and runs the action
- the first status or realtime snapshot only records the reviews; afterwards a review turning `running` toasts `Review started` / `Follow-up started`, a new recent review toasts `Review completed` / `Follow-up completed` or `Review failed`
- each such notification also raises a desktop notification when permission is granted (permission is requested at start while undecided); clicking it focuses the page and opens the merge request URL in a new tab

### Logs

- the logs button toggles the logs sheet (`#mr-sheet`); opening it loads `/api/logs` (opening anyway on failure), locks the page scroll and lists the logs newest first with time, level and data, or `No logs`; the header counts the errors and warnings
- realtime `log` messages append to the logs (200 kept) and refresh an open sheet; `Clear logs` empties them; the close button, the overlay and `Escape` close the sheet

### Loading indicator

- the indicator appears 260 ms after a non-quiet load starts and stays at least 420 ms; its label names the first loading source (`status`, `reviewFiles`, `stats`, `mrTracking`) or the generic sync text
- once the status loaded once, a status or MR-tracking refresh alone is quiet: no indicator, the body gets `is-quiet-refresh`

### Session metrics

- the footer shows `Session: <approved> approved · <parked> parked`; its title details the first useful action delay, the action count, the average priority resolution and the action breakdown
- the views report the useful actions and the priority items through the session activity port

### View slots (wave 3)

- each view lot owns one slot file `src/frontend/main/slots/<slot>.slot.main.ts` exporting a `ViewSlot` (`translations`, `mount(ports)`); the shell registers every slot with a placeholder that mounts nothing
- `app.main.ts` merges every slot's translations into the page translator and mounts every slot once the shell is mounted, before the WebSocket connects

## Scenarios

- default view: {no stored view} → `queue` shown, `tribunal`, `team`, `worktrees`, `monitoring` hidden
- stored view: {`review-flow-active-view` = `team`} → `team` shown + nav button `Team` active
- switch view: {click `data-action="view"` `data-view="worktrees"`} → `worktrees` shown + stored `worktrees`
- queue badge: {queue count 7 published} → nav `Reviews 7` + switcher count `7` (hidden on the overview)
- tribunal live: {tribunal live published} → nav `Courtroom` with live dot and `LIVE`
- restore project: {stored tab `/repos/api`, repositories `/repos/api`} → config of `/repos/api` loaded + switcher label `api`
- unknown stored tab: {stored tab `/repos/gone`} → overview + label `All projects`
- project loaded: {GitLab project, provider `anthropic`, model `opus-4`, SLA 12 h} → config info `GitLab` + `AI engine: Anthropic / opus-4` + SLA badge `12h` + `/api/gitlab/status` checked
- project refused: {`/api/project-config` answers `{ success: false, error: "Missing fields: reviewSkill" }`} → config status `Missing fields: reviewSkill`
- saved config: {project `/repos/api` open, settings saved with SLA 48 h} → SLA badge `48h` + selection `loaded` from `saved` + no platform re-check
- toggle language: {language `en`, click `toggle-language`} → `fr` stored + POST `/api/settings/language` `{ language: "fr" }` + nav `Équipe`
- server language wins: {stored `en`, `/api/settings` answers `fr`} → shell in French + `fr` stored
- text size: {`normal`, click `cycle-text-size`} → `data-text-size="large"` + toggle `115%`
- popovers: {health open, click `toggle-capacity`} → capacity open + health closed
- outside click: {switcher open, click outside the popovers} → every popover closed
- engine down: {`/api/ai-engine/status` answers unavailable with remediation `claude login`} → pill `Something is down` + notice with `claude login`
- live link: {socket open} → footer `WebSocket connected`
- offline: {socket closed, `/api/status` fails} → footer `Server unreachable` + pill `Something is down`
- version available: {status version 4.0.1, latest 4.1.0} → popover `Update to v4.1.0` + version line `v4.0.1 · 4.1.0 available`
- update started: {POST `/api/version/update` answers `started`, `/health` answers 200 at 5 s} → toast `Restarting server...` + page reloaded
- permission denied: {update answers `permission-denied` with command `npm i -g reviewflow`} → manual command shown + copy toasts `Command copied!`
- refused update: {update refused, 2 reviews in progress} → toast `2 reviews in progress. Try again once the reviews are done.`
- capacity: {headerCapacity running 1 of 2, 1 queued review} → badge `1/2 · 1`
- review started: {review `!42` turns running after the first snapshot} → toast `Review started for !42` + desktop notification
- first snapshot: {first status with 3 recent reviews} → no toast
- logs: {2 logs, one error, click `toggle-logs`} → sheet open, newest first, `1 errors`
- realtime log: {sheet open, realtime `log`} → new log listed first
- quiet refresh: {status loaded once, status refresh} → no indicator + body `is-quiet-refresh`
- first load: {status loading for 300 ms} → indicator `Refreshing live status...` shown after 260 ms
- session metrics: {one approve and one park reported} → footer `Session: 1 approved · 1 parked`
- slots: {placeholder slots} → shell mounted, every slot mounted once, translations merged
- french shell: {language fr} → nav `Reviews`, `Tribunal`, `Équipe`, `Worktrees`, `Monitoring`

## Out of Scope

- the views themselves (queue, PR detail, team, worktrees, monitoring, overview, project management, settings, economics, tribunal) — lots 248 to 253 plug them into the slots
- making the preview page the served index (lot 254)
- realtime messages owned by the views (`backfill-*`, `budget-*`, `pending-changed`) and the `state` side effects of the views (MR tracking, tribunal, overview)
- any backend change

## Glossary

| Term | Definition |
|------|------------|
| shell | The frame of the index page: header, view navigation, project selection, health, capacity, toasts, logs, loading indicator, footer, and the realtime link |
| view slot | The extension point a wave-3 lot fills: one `src/frontend/main/slots/<slot>.slot.main.ts` file exporting `{ translations, mount(ports) }` |
| shell ports | The shared contracts the shell hands to every slot (`ShellPorts` in `src/frontend/shared/shell/viewSlot.ts`) |
| project selection | The overview or one project, with its loading status and loaded config, published by the shell |
| review jobs | The active and recent reviews from `/api/status` and the realtime `init` / `state` / `progress` messages, published by the shell |
