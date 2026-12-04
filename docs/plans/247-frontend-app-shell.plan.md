# Dashboard app shell — plan

## Status: implemented

Spec: `docs/specs/247-frontend-app-shell.md`. Master plan: `docs/plans/244-frontend-clean-architecture-migration.plan.md`. Pattern: `docs/plans/244-frontend-foundation.plan.md`.

## Steps

1. Shared shell pieces (`src/frontend/shared/`): observable state and intents, the `ShellElement` seam, the ports handed to the views, the header popovers store, the language switch, the browser adapters, the AI provider catalog.
2. Acceptance test `src/tests/acceptance/frontend/247-frontend-app-shell.acceptance.test.ts` (RED), driven through `mountAppShell` with a fake page.
3. Modules, inside-out (entities → use cases → presenters → views → gateways → controllers → composition), one per shell concern.
4. `main/appShell.main.ts` (composition of the shell, testable), `main/app.main.ts` (browser wiring + slots), `main/slots/*.slot.main.ts` (placeholders), `app.html` (legacy shell markup).
5. Acceptance GREEN, `yarn verify`, `yarn build`.

## Layout

```
src/frontend/
├── app.html                                   # legacy index markup (ids/classes kept), inline handlers removed
├── main/
│   ├── app.main.ts                            # browser adapters, page regions (getElementById), VIEW_SLOTS, start
│   ├── appShell.main.ts                       # mountAppShell(dependencies, regions) → { ports, start, unmount }
│   └── slots/<slot>.slot.main.ts              # one ViewSlot per wave-3 view (placeholders)
├── modules/
│   ├── shellNavigation/   view nav, .view visibility, nav badges, project switcher count → NavigationPort, NavigationBadgesPort
│   ├── projectSelection/  /api/repositories, tabs, /api/project-config, footer config, SLA badge → ProjectSelectionPort, RepositoriesPort
│   ├── shellChrome/       language toggle (/api/settings), text size, header button labels, popover dismissal
│   ├── serverActivity/    /api/status every 5 s + realtime init/state/progress → ReviewJobsFeed, ServerStatusFeed (no view)
│   ├── systemHealth/      health pill/popover, AI engine + platform CLI checks and notices, footer connection/version, version update
│   ├── capacity/          header capacity badge + popover (/api/overview headerCapacity)
│   ├── notifications/     toast region (the page Notifier), review notifications (toast + desktop)
│   ├── logs/              logs sheet in #mr-sheet (/api/logs + realtime log)
│   ├── sessionMetrics/    footer session metrics → SessionActivity
│   └── dataLoading/       data loading indicator → LoadingTracker
└── shared/
    ├── aiProviderCatalog.ts                   # catalog + formatActiveEngineLabel (also for lots 249 and 252)
    ├── browser/browserShellAdapters.ts        # Lucide, page reload/scroll, clipboard, desktop notifications, badge pop, ripples
    └── shell/
        ├── viewSlot.ts                        # ViewSlot, ShellPorts, ShellIntents, placeholderViewSlot
        ├── observableValue.ts                 # ReadableValue, ObservableValue, IntentChannel
        ├── projectSelection.ts                # ProjectSelection, ProjectConfig, Repository + ports
        ├── navigation.ts                      # SHELL_VIEWS, NavigationPort, NavigationBadgesPort
        ├── activityPorts.ts                   # Notifier, SessionActivity, LoadingTracker, ReviewJobsFeed
        ├── browserPorts.ts                    # IconRenderer, PageControl, ClipboardWriter, DesktopNotifier, VisualEffects
        ├── serverStatusFeed.ts                # ServerStatusReport (shell-internal)
        ├── shellPopovers.ts                   # the three header popovers and their exclusivity
        ├── languageSwitch.ts                  # switches the translator, then notifies
        └── shellElement.ts                    # ShellElement seam (attributes, classes, hidden, style) + event helpers
```

The shell drives stable legacy elements (attributes, classes, `hidden`) through `ShellElement`, a widening of the foundation `ViewRoot` kept in a new shared file (no foundation file edited). Elements rendered by the shell itself and looked up afterwards (`#header-capacity-badge`, `.sheet-logs-content`) are passed as lookup functions.

## How a lot plugs its view into the shell

This section is the contract for lots 248 to 253.

### 1. Your slot file — the only composition file you edit

| Lot | Slot file(s) in `src/frontend/main/slots/` | Legacy containers (already in `app.html`) |
|-----|-------------------------------------------|-------------------------------------------|
| 248 | `reviewQueue.slot.main.ts` | `#live-reviews`, `#review-queue`, `#completed-reviews-section` (`#merged-reviews`, `#recent-reviews`, `#completed-reviews-count`), `#cancel-modal`, `#mark-merged-modal`, `#dormant-close-modal`, queue keyboard |
| 249 | `prDetail.slot.main.ts` | `#side-panel`, `#side-drawer-overlay`, `#open-ember-drawer-btn` (`data-action="open-ember"`), MR sheet content in `#mr-sheet-content` |
| 250 | `team.slot.main.ts` | `#team-section` in `#view-team` (`#open-stats-sheet-btn` has `data-action="open-stats"`), `#dev-sheet` (`#dev-sheet-overlay` has `data-action="close-dev-sheet"`), `#pattern-action-modal` |
| 251 | `worktrees.slot.main.ts`, `monitoring.slot.main.ts` | `#worktree-section` in `#view-worktrees`; `#view-monitoring` (header, `#monitoring-refresh-btn`, `#monitoring-section`) |
| 252 | `overview.slot.main.ts`, `projectManagement.slot.main.ts`, `settings.slot.main.ts`, `economics.slot.main.ts` | `#overview-section` content; `#manage-projects-toggle` + `#manage-panel`; `#open-settings-modal-btn` + `#settings-modal`; `#open-economics-sheet-btn` (`data-action="open-economics"`), `#header-budget-label`, `#economics-sheet` (`data-action="close-economics-sheet"` on the overlay and the close button) |
| 253 | `tribunal.slot.main.ts` | `#tribunal-section` in `#view-tribunal` |

Replace the placeholder with a `ViewSlot`:

```ts
import { composeReviewQueue } from '@/frontend/modules/reviewQueue/reviewQueue.composition.js';
import { reviewQueueTranslations } from '@/frontend/modules/reviewQueue/reviewQueue.translations.js';
import type { ViewSlot } from '@/frontend/shared/shell/viewSlot.js';

export const reviewQueueSlot: ViewSlot = {
  translations: [reviewQueueTranslations],
  mount(ports) {
    const root = document.getElementById('review-queue');
    if (!root) return () => {};
    return composeReviewQueue({
      httpClient: ports.httpClient,
      realtimeClient: ports.realtimeClient,
      scheduler: ports.scheduler,
      translator: ports.translator,
      projectSelection: ports.projectSelection,
      reviewJobs: ports.reviewJobs,
      notifier: ports.notifier,
    }).mount(root);
  },
};
```

- `mount` runs once, after the shell is mounted and **before** the shell starts (status poll, project restore, WebSocket connect), so subscriptions made in `mount` see the first project selection and the first realtime messages.
- The slot file lives in `main/`: it may use `document` to find its containers by their legacy ids. Your module never imports another module nor `main/`.
- **`app.main.ts`: no line to touch.** All ten slots are already imported (lines 3–12) and listed in `VIEW_SLOTS` (lines 33–44); their translations are merged at line 162 and they are mounted at line 184. Only a lot that needs a slot that does not exist adds one import and one `VIEW_SLOTS` entry — no lot of the master plan needs to.
- **`app.html`: touch only your own block**, to add the `data-action` attributes replacing the inline handlers the shell removed (`closeCancelModal`, `confirmCancelReview`, `closeMarkMergedModal`, `confirmMarkAsMerged` in lot 248's modals) or the attributes your view needs. Keep ids and classes.

### 2. Translations

- One `<module>.translations.ts` per module (`{ en, fr }`, keys prefixed by the module name), returned in your slot's `translations`. `app.main.ts` merges every slot dictionary into the page `DictionaryTranslator` (it throws on a duplicate key at start).
- Texts must be the legacy ones; legacy keys such as `queue.*` become `<module>.…` keys with the same texts.
- Render again on `ports.language.subscribe(...)` (the language switch changes the translator before notifying).

### 3. Ports (`ShellPorts` in `src/frontend/shared/shell/viewSlot.ts`)

| Port | Type | Use |
|------|------|-----|
| `httpClient`, `realtimeClient`, `scheduler`, `translator`, `storage` | foundation | as in lot 244; subscribe to your own realtime messages through a `*.realtime.gateway.ts` (`state` side effects: MR tracking 248, tribunal live state 253, overview 252; `pending-changed` 248; `backfill-*` 250; `budget-status` / `budget-exceeded` 252). The shell handles `init`, `state` (jobs), `progress`, `log`, `pong`. Never call `realtimeClient.connect()`. |
| `language` | `ReadableValue<Language>` | re-render on change |
| `projectSelection` | `ProjectSelectionPort` | `current()` / `subscribe()`: `{ kind: 'overview' }` or `{ kind: 'project', path, status: 'loading' \| 'loaded' \| 'failed' }`; `loaded` carries `config` (shell fields + `rawConfig` to validate yourself) and `origin: 'opened'` (fetch the project data) or `'saved'` (config refreshed after a settings save, legacy did not reload data). `selectProject(path)` (overview cards), `selectOverview()`, `applySavedConfig(rawConfig)` (settings save, lot 252). |
| `repositories` | `RepositoriesPort` | known repositories; `replace(list)` after an add / delete / toggle (lot 252) re-renders the tabs and the setup link |
| `navigation` | `NavigationPort` | `current()` / `subscribe()` the active view (`queue`, `tribunal`, `team`, `worktrees`, `monitoring`) to start/stop pollers, close the drawer on `tribunal`, animate worktrees, render the team; `show(view)` |
| `navigationBadges` | `NavigationBadgesPort` | `publish({ queue })` (248, also the switcher count), `publish({ team })` (250, defect patterns), `publish({ worktrees })` (251), `publish({ tribunalLive })` (253) |
| `notifier` | `Notifier` | `notify(message, 'info' \| 'success' \| 'error', { durationMilliseconds?, action?: { label, run } })` — the legacy `showToast` (one toast at a time) |
| `sessionActivity` | `SessionActivity` | `trackAction('followup' \| 'open' \| 'approve' \| 'cancelReview' \| 'syncThreads' \| 'park' \| 'other')` (legacy `trackUsefulAction`; `markAsMerged` was `other`), `trackPriorityItems({ nowLaneItemId, pendingFixIds })` (legacy `updatePriorityItemTracking`, lot 248) |
| `loading` | `LoadingTracker` | `start(source)` / `finish(source)` around `reviewFiles`, `stats`, `mrTracking` loads (legacy `setLoadingFlag`); the shell owns `status` |
| `reviewJobs` | `ReviewJobsFeed` | active and recent reviews (status poll every 5 s + realtime `init` / `state` / `progress`), raw server records: validate the fields you read in your gateway. Do not poll `/api/status` yourself. |
| `icons` | `IconRenderer` | `refresh()` after rendering `<i data-lucide>` |
| `clipboard` | `ClipboardWriter` | `write(text)` (briefs, snippets, action plans) |
| `intents.openTribunal` | `IntentChannel<{ jobId, mrNumber }>` | 248/249 `request(...)`, 253 `subscribe(...)` then `navigation.show('tribunal')` (legacy `openTribunalForPr`) |
| `intents.focusReviewQueue` | `IntentChannel<{ author, lane, slaBreachOnly }>` | 250 `request(...)` (`filter-member`, `filter-member-sla`, `jump-*`), 248 `subscribe(...)`, applies the filter then `navigation.show('queue')` (legacy `showMemberQueue`) |

### 4. Shared page behaviors owned by the shell

- `#mr-sheet` closing (`data-action="close-mr-sheet"` on the overlay and on the sheet close buttons, and `Escape`) belongs to the shell (logs). Lot 249 renders its MR sheet into `#mr-sheet-content`, adds `open` to `#mr-sheet` / `#mr-sheet-overlay` and `overflow: hidden` on the body, and reuses `data-action="close-mr-sheet"`.
- `Escape` closes the header popovers and `#mr-sheet`; each lot closes its own overlays on `Escape` (listen to `keydown` on `document`, read the key with `keyOf` from `shared/shell/shellElement.ts`).
- `#overview-section` visibility and `body.overview-tab-active` follow the project selection (shell); lot 252 renders its content.
- `#header-sla-label` is written by the shell from the loaded config (`applySavedConfig` refreshes it); `#header-settings-label` and the header button titles are shell labels.
- `formatActiveEngineLabel` and the AI provider catalog live in `src/frontend/shared/aiProviderCatalog.ts`.

## Decisions

| Topic | Decision | Why |
|-------|----------|-----|
| Slot files | one `main/slots/<slot>.slot.main.ts` per view, all registered now | wave-3 lots edit only their own file: no conflict in `app.main.ts` |
| Shell state | `ObservableValue` stores created by the compositions, exposed read-only through ports | no module-level state, modules stay sealed |
| DOM seam | `ShellElement` in `shared/shell/` (new file) instead of editing `domSeam.ts` | the shell drives stable elements; no edit of a foundation file shared with wave 2 |
| Review jobs | one shell feed (`/api/status` + realtime) handed raw to the views | one poll for the page like legacy; each view validates what it reads |
| Reference slice | `modules/serverStatus` stays, no longer mounted on the preview page | wave-2 lots copy it; the legacy index has no such readout |
