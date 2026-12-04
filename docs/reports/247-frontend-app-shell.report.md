# Dashboard app shell — report

Spec: `docs/specs/247-frontend-app-shell.md` (implemented). Plan and the view-plugging contract: `docs/plans/247-frontend-app-shell.plan.md` (section "How a lot plugs its view into the shell").

## Delivered

- **Preview page** `src/frontend/app.html`: the legacy index markup (header, views, side panel, sheets, modals, toasts, footer) with the same ids and classes, `body.shell`, the vendored Lucide script; inline `on…=` handlers replaced by `data-action` attributes (or removed where the owning lot decides).
- **Ten shell modules** under `src/frontend/modules/`: `shellNavigation`, `projectSelection`, `shellChrome`, `serverActivity`, `systemHealth`, `capacity`, `notifications`, `logs`, `sessionMetrics`, `dataLoading` (layers and suffixes of lot 244, one translations dictionary each, keys prefixed by the module).
- **Composition**: `main/appShell.main.ts` (`mountAppShell(dependencies, regions)` → `{ ports, start, unmount }`, no browser global, driven by the acceptance test), `main/app.main.ts` (browser adapters, page regions, `VIEW_SLOTS`, start, WebSocket connect), `main/slots/*.slot.main.ts` (ten placeholders, one per wave-3 view).
- **Shared pieces** (all new files, see below) and the view-plugging contract.

## Verification

- `yarn verify`: typecheck (3 programs) + lint (0 errors) + format + **715 test files / 5885 tests passed** (base branch: 679 / 5672).
- `yarn build`: green; `dist/dashboard/app.html` + `assets/app-<hash>.js` (181 kB, 50 kB gzip — zod plus ten modules).
- Coverage of `src/frontend/**` (frontend tests): 94.9 % statements, 88.0 % branches, 97.0 % functions, 96.2 % lines (`main/app.main.ts` and `attachButtonRipples` uncovered: real DOM only).
- Acceptance test `src/tests/acceptance/frontend/247-frontend-app-shell.acceptance.test.ts`: 26 scenarios through the real `mountAppShell` with a fake page, a fake server, `FakeRealtimeClient` and `ManualScheduler`.
- Every element id / class looked up by `app.main.ts` exists in `app.html` (checked by script: 52 lookups, 0 missing).
- Not verified in a real browser session (no browser available to the lot), like lot 244.

## Parity checklist

| Legacy behavior | Where now |
|-----------------|-----------|
| View nav, `.view` visibility, `review-flow-active-view`, scroll to top, badges, LIVE pill, switcher count | `shellNavigation` |
| Repositories, tabs (SLA counts, `is-breach`), setup link, `review-flow-active-tab` restore, `review-flow-current-project`, `overview-tab-active`, `#overview-section` visibility, `/api/project-config`, footer config status/info, SLA badge | `projectSelection` |
| FR/EN toggle (`/api/settings`, `/api/settings/language`, `review-flow-language`, `lang`), text size (`review-flow-text-size`, `data-text-size`), header button labels, popover exclusivity, outside click, `Escape` | `shellChrome` + `shared/shell/shellPopovers.ts` |
| `/api/status` every 5 s, realtime `init` / `state` / `progress`, `status` loading flag | `serverActivity` |
| Health pill and lines, AI engine check (`/api/ai-engine/status?projectPath=`), platform CLI check and login instructions, footer connection (WebSocket / polling / offline), footer version, version tag, check / update / restart polling / manual command / copy | `systemHealth` |
| Capacity badge (`/api/overview` `headerCapacity`, queued count, saturation, pulse), capacity popover | `capacity` |
| One toast at a time (`#toast-container`, 3.2 s, action button), review notifications (first snapshot recorded only), desktop notifications (permission asked while undecided, click focuses and opens the MR) | `notifications` |
| Logs sheet in `#mr-sheet` (`/api/logs`, 200 kept, newest first, error count, clear, close on overlay / button / `Escape`), realtime `log` | `logs` |
| Footer session metrics and title | `sessionMetrics` |
| Loading indicator (260 ms delay, 420 ms minimum, quiet refresh, label per source) | `dataLoading` |
| Button ripples, badge pop, Lucide refresh | `shared/browser/browserShellAdapters.ts` |

## Shared pieces added to `src/frontend/shared/` (no foundation file edited)

| Path | Purpose |
|------|---------|
| `shared/shell/viewSlot.ts` | `ViewSlot`, `ShellPorts`, `ShellIntents`, `placeholderViewSlot()` — the plug contract |
| `shared/shell/observableValue.ts` | `ReadableValue`, `ObservableValue`, `IntentChannel` |
| `shared/shell/projectSelection.ts` | `ProjectSelection`, `ProjectConfig`, `Repository`, `ProjectSelectionPort`, `RepositoriesPort` |
| `shared/shell/navigation.ts` | `SHELL_VIEWS`, `NavigationPort`, `NavigationBadgesPort` |
| `shared/shell/activityPorts.ts` | `Notifier`, `SessionActivity`, `LoadingTracker`, `ReviewJobsFeed` |
| `shared/shell/browserPorts.ts` | `IconRenderer`, `PageControl`, `ClipboardWriter`, `DesktopNotifier`, `VisualEffects` |
| `shared/shell/serverStatusFeed.ts` | status poll outcome (shell-internal) |
| `shared/shell/shellPopovers.ts` | header popovers and their legacy exclusivity |
| `shared/shell/languageSwitch.ts` | switches the translator, then notifies the views |
| `shared/shell/shellElement.ts` | `ShellElement` seam (widening of `ViewRoot`), `targetMatchesWithin`, `keyOf` |
| `shared/browser/browserShellAdapters.ts` | Lucide, page reload / scroll, clipboard, desktop notifications, badge pop, button ripples |
| `shared/aiProviderCatalog.ts` | AI provider catalog + `formatActiveEngineLabel` (for 249 Ember context and 252 settings) |

Test kit: `stubs/frontend/fakeShellElement.stub.ts`, `fakeHttpServer.stub.ts`, `inMemoryStorage.stub.ts`, `shellPorts.stub.ts` (recording notifier, session activity, loading, icons, page, clipboard, desktop, effects), `helpers/frontend/fakeAppShellPage.ts`, builders for `/api/status`, review jobs, repositories, project configs.

## Deviations

| Topic | Deviation | Why |
|-------|-----------|-----|
| `serverStatus` readout | the lot-244 reference slice is no longer mounted on the preview page (module kept) | the legacy index has no such readout; wave-2 lots copy the slice |
| Markup | `data-action` replaces inline handlers: `toggle-logs`, `close-mr-sheet`, `open-economics`, `close-economics-sheet`, `open-stats`, `close-dev-sheet`; project tabs carry `data-action="select-project-tab"`; version buttons `check-for-updates` / `trigger-version-update` / `copy-update-command`; logs sheet `clear-logs`. The cancel / mark-merged modal handlers are removed (lot 248 wires them) | no inline handlers in `src/frontend` |
| Hidden `#language-select` | removed | invisible dead UI whose only purpose was an inline `onchange` |
| `Escape` | the shell closes the popovers and `#mr-sheet`; the dev / economics sheets and the drawer are closed by their lots | each lot owns its overlay |
| Manual update command | escaped by the `html` template (legacy injected it raw in HTML and in an inline `onclick` string) | inherent to the foundation; visible text unchanged |
| Settings save seam | `ProjectSelectionPort.applySavedConfig` + `origin: 'saved'` | legacy mutated `currentProjectConfig` in place; lot 252 needs a port to do the same without editing the shell |

## Legacy bugs noticed (kept, not fixed)

- `worktreeHealth` is never assigned in `index.html`: the health "Worktrees" line is always neutral and empty.
- Switching project A then B quickly: A's late `/api/project-config` answer overwrites B's config (no stale guard). Kept: the late answer is published.
- A refused project config keeps the previous `currentProjectPath`: legacy kept polling the previous project. Exposed as `status: 'failed'`, views decide.
- The footer engine caption (`AI engine` / `moteur IA`) is not re-translated on language change.
- The logs sheet error count is computed at opening only (realtime logs and "Clear logs" do not update it).
- Every successful status poll re-renders the version button to its default label and enables it, even while checking or restarting.
- Toggling the health popover does not close the capacity popover (the reverse does).
- The AI engine notice is never hidden when the engine becomes unavailable without remediation.
- A language change re-checks the platform CLI.
- `getQuietRefreshSectionIdentifiers` targets ids absent from the redesigned page (`pending-fix-section`, `active-reviews-section`, `active-followups-section`): only `#completed-reviews-section` ever gets `is-refreshing`.
- `copyUpdateCommand` leaves an unhandled rejection when the clipboard is unavailable (now ignored, no toast either way).
- `ws://` is hard-coded (already noted by lot 244).

## What later lots must know

- Plug your view by editing only your slot file in `src/frontend/main/slots/` (table in the plan); `app.main.ts` needs no change; `app.html` only in your own block.
- Never poll `/api/status` nor call `realtimeClient.connect()`: use `ports.reviewJobs` and subscribe to your own realtime messages.
- Fetch project data on `projectSelection` `loaded` with `origin: 'opened'`, reset on `overview`; `rawConfig` is unvalidated.
- Publish your counts with `ports.navigationBadges`, report actions with `ports.sessionActivity`, wrap your loads with `ports.loading`, toast with `ports.notifier`.
- Cross-view requests go through `ports.intents.openTribunal` and `ports.intents.focusReviewQueue`; a new cross-lot seam means a new shared port file plus an entry in `ShellPorts` and `mountAppShell` (coordinate).
- `#mr-sheet` closing belongs to the shell (`close-mr-sheet`); lot 249 renders into `#mr-sheet-content`.
- After a settings save, lot 252 calls `ports.projectSelection.applySavedConfig(config)` and `ports.repositories.replace(list)` after project mutations.
- Lot 251 renders its own view headers (`#i18n-view-worktrees`, `#i18n-view-monitoring`); lot 248 the completed-reviews labels; lot 249 the drawer labels; lot 252 the economics labels (legacy `renderStaticLabels`).
- Size-limit warnings (oxlint) remain on a few shell files (`mountAppShell`, `pageRegions`, `systemHealth.controller.ts` 221 lines): tracked debt, not errors.
