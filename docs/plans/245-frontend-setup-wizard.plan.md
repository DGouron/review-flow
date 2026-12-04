# Setup wizard page — plan

## Status: implemented

Spec: `docs/specs/245-frontend-setup-wizard.md`. Master plan: `docs/plans/244-frontend-clean-architecture-migration.plan.md` (lot 245). Base branch: `refactor/244-frontend-foundation`.

## Module `src/frontend/modules/setupWizard/`

| Layer | Files | Role |
|-------|-------|------|
| entities | `setupRunEvent.ts` | step ids, statuses, the event union received from the stream or rebuilt from the polled state, answer prompts |
| | `setupProgress.ts` | pure rules: fold events into the 10 step rows, extract banners, completion, step to announce, pending prompt |
| | `avatarState.ts` | avatar state of an event list, avatar-or-fallback decision |
| | `setupAnswer.ts` | answers by kind, offered-option check, input body |
| | `setupWizardSession.ts` | the page state (attached run, displayed events, disconnection, relaunch, answer feedback) and its snapshot |
| | `setupRun.gateway.ts`, `setupRunEvents.gateway.ts`, `setupCompletion.gateway.ts` | contracts |
| usecases | `startSetupRun`, `recordSetupEvent`, `handleSetupStreamLoss`, `pollSetupProgress`, `submitSetupAnswer`, `relaunchSetup` | one intention each, state kept in the session |
| gateways | `setupRun.http.gateway.ts` | start / cancel / input / state, Zod at the boundary |
| | `setupRunEvents.realtime.gateway.ts` | SSE stream over the new `EventStreamClient` port, Zod per event |
| | `setupCompletion.storage.gateway.ts` | `reviewflow.setup.completed` write + cross-tab change |
| presenters | `setupWizard.presenter.ts` | snapshot → page view model (rows, banners, form, avatar status, announcement, toggles), translations |
| | `wireframeAvatar.presenter.ts` | avatar state + time → stroke frame (colour token, line width, projected segments, rotation) |
| views | `setupWizard.view.ts` | rows, banners, answer form, plain text — `html` templates |
| controllers | `setupWizard.controller.ts` | binds the page regions, `data-action` delegation (click + submit), stream, polling, redirects |
| | `wireframeAvatar.controller.ts` | canvas drawing adapter: animation-frame loop that strokes the presenter's frame |

## Shared pieces (new files in `src/frontend/shared/foundation/`)

- `eventStream.ts` + `eventSourceStreamClient.ts` — SSE port and its `EventSource` implementation: closes on the `end` event or on error, never reconnects (legacy semantics).
- `storageChanges.ts` — cross-tab `storage` event port + `window` implementation.
- `animationFrames.ts` — `requestAnimationFrame` port + browser implementation.
- `canvasSeam.ts` — the stroke-only slice of a 2D canvas.
- `elementSeam.ts` — `hidden` / `disabled` / `dataset` toggles and `readFieldValues` (form input values by field name).

No existing foundation file is edited.

## Page

`src/frontend/setup.html` (legacy markup, `vite-ignore` on `styles.css`, `data-action="relaunch-setup"` on the relaunch button) + `src/frontend/main/setup.main.ts`, registered in `vite.config.ts`. Translator pinned to `fr` (the legacy page ignores the language preference).

## Steps

1. Acceptance test `src/tests/acceptance/frontend/245-frontend-setup-wizard.acceptance.test.ts` RED (real `composeSetupWizard`).
2. Shared ports, TDD each.
3. Entities → use cases → presenters → views → gateways → controllers → composition (TDD inside-out).
4. Page + main + Vite entry; acceptance GREEN.
5. Delete legacy `setup.html`, the five `setupWizard*` modules, their unit tests; trim the legacy acceptance tests 184/188 to their backend assertions (their frontend assertions move to the 245 acceptance test).
6. `yarn verify`, `yarn build`, report.
