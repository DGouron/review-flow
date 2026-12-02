# Setup wizard page — report

Spec: `docs/specs/245-frontend-setup-wizard.md` (implemented). Plan: `docs/plans/245-frontend-setup-wizard.plan.md`. Base: `refactor/244-frontend-foundation`.

## Delivered

- **Module `src/frontend/modules/setupWizard/`** across every layer: entities (`setupRunEvent`, `setupProgress`, `avatarState`, `setupAnswer`, `setupRun`, `setupWizardSession` + 3 gateway contracts), 6 use cases (`startSetupRun`, `recordSetupEvent`, `handleSetupStreamLoss`, `pollSetupProgress`, `submitSetupAnswer`, `relaunchSetup`), 3 gateways (`setupRun.http`, `setupRunEvents.realtime` over SSE, `setupCompletion.storage`), 3 presenters (`setupWizard`, `setupAnswerForm`, `wireframeAvatar`), one view file, 2 controllers (`setupWizard`, `wireframeAvatar`), composition and `{ en, fr }` translations.
- **Page**: `src/frontend/setup.html` (legacy markup verbatim, `styles.css` with `vite-ignore`, `data-action="relaunch-setup"` added on the relaunch button) + `src/frontend/main/setup.main.ts`, registered in `vite.config.ts`. Served at `/dashboard/setup.html`; the server's `/setup` redirect is unchanged.
- **Deleted**: `src/dashboard/setup.html`, `src/dashboard/modules/setupWizard{,Stream,Forms,Avatar,AvatarRenderer}.js`, their five unit tests, and `src/tests/acceptance/188-setup-wizard-wireframe-avatar.acceptance.test.ts`. Nothing else imported them (only a comment in `emberAvatarRenderer.js` mentions the renderer).
- **Legacy acceptance tests trimmed** to their backend assertions: `184-setup-wizard-dashboard-jarvis` (keeps the SSE guard checks) and `184-setup-wizard-forms` (keeps the B1 route tests that post the exact `{ runId, kind, value }` bodies). Their dashboard assertions moved to `src/tests/acceptance/frontend/245-frontend-setup-wizard.acceptance.test.ts` (10 rows, no 11th banner row, resume/done banners, form payloads, avatar state timeline, reduced-motion fallback).

## Shared pieces added (new files, no existing foundation file edited)

| File | Purpose |
|------|---------|
| `shared/foundation/eventStream.ts` | SSE port: `open(url, { onMessage, onClosed })` → `{ close }` |
| `shared/foundation/eventSourceStreamClient.ts` | `EventSource` implementation: closes for good on the `end` event or the first error (legacy semantics, no browser auto-reconnect), never reports a consumer close |
| `shared/foundation/storageChanges.ts` | cross-tab `storage` event port + `WindowStorageChanges` |
| `shared/foundation/animationFrames.ts` | `requestAnimationFrame` port + `BrowserAnimationFrames` |
| `shared/foundation/canvasSeam.ts` | `StrokeCanvas` / `StrokeContext`: the stroke-only slice of a 2D canvas (types) |
| `shared/foundation/elementSeam.ts` | `VisibilityTarget` / `DisableTarget` / `DataAttributeTarget` + `readFieldValues(form, name)` (typed values, checked boxes only) |

Real DOM objects satisfy every seam structurally (checked by `tsc` in `setup.main.ts`); tests use small Node fakes (`src/tests/stubs/frontend/`). The fakes stay plain objects — no DOM re-implementation, no happy-dom.

## Design notes

- **Page regions instead of one root**: the static skeleton (shell, canvas, banners, hidden toggles) is kept from the legacy HTML so the canvas is never recreated. `SetupWizardController.mount(page)` receives the 12 regions; events are delegated on the shell (`click`: `relaunch-setup`, `confirm-setup-prompt`, `choose-setup-option`; `submit`: `answer-setup-prompt`).
- **State**: `SetupWizardSession` (entity, created by the composition) holds the run, streamed / displayed events, disconnection, relaunch request and answer feedback; only use cases change it; the presenter reads its snapshot.
- **Avatar**: rules (state of an event list, avatar-or-fallback) are entities; per-state visuals, icosahedron geometry and projection live in `WireframeAvatarPresenter` (pure, one frame per call); `WireframeAvatarController` is the canvas drawing adapter — it only keeps the loop bookkeeping (state shown, rotation, last frame time) and strokes the frame through the `StrokeCanvas` seam. **Visual output identical**: the presenter was checked with `toStrictEqual` against the legacy `projectVertex` / `avatarStateToVisual` for all 6 states and several frame times before the legacy file was deleted; golden values from that run are pinned in `wireframeAvatar.presenter.test.ts`.
- **Translations**: the legacy page never used `t()` and is French. `setup.main.ts` pins the translator to `fr`; the `fr` dictionary is the legacy text verbatim (including its English step labels, status labels and screen-reader announcement); `en` holds proper English for a later product decision.
- **Form errors** are view-model state (cleared by the next event, like the legacy re-render); the typed text / checked boxes are kept in the re-rendered form.

## Parity checklist

| Behavior | Status |
|----------|--------|
| `POST /api/setup/start` (no body); 409 → read-only notice + relaunch, prompts never interactive | kept |
| `data-boot` pending → ready once a run is attached; `data-reduced-motion="true"` | kept |
| SSE `/api/setup/events?runId=<encoded>`; closed on `end` / error, no reconnection | kept |
| 10 rows in order, `pending` default, message = prompt for awaiting steps, remediation | kept (same classes, `data-step-id`, `data-status`) |
| Banners in arrival order (`REPRISE`, `SETUP TERMINÉ`, `INSTRUCTIONS`, `ATTENTION`); resume text as heading, sticky | kept |
| Live region: step in progress, else last non-pending step, only when it changes | kept (`setHtmlIfChanged` on the announcement text) |
| Avatar when 2D canvas and no reduced motion; status `// ÉTAT — <STATE>`; same frame math and colours (`#F4A93D` fallback) | kept |
| Forms (text / confirm / choice / multi-select), same markup, `.setup-avatar-form:empty` when no form | kept (+ `data-action` attributes) |
| `POST /api/setup/input` `{ runId, kind, value }`; option not offered refused before posting; `no-active-run` / refused / network messages | kept |
| Owner stream loss → disconnect banner + relaunch + poll now and every 2 s; observer → one silent poll; failed poll changes nothing | kept |
| Done → `reviewflow.setup.completed` = timestamp, stream closed, `/dashboard/` after 3 s (0 with reduced motion), avatar loop stopped | kept |
| Other tab writes the key → `/dashboard/` at once | kept |
| Relaunch: disabled, `POST /api/setup/cancel` (failure ignored), `/setup` | kept |

## Deviations

| Topic | Legacy | Now | Why |
|-------|--------|-----|-----|
| Malformed `/api/setup/start` answer (non-409 error, or no `runId`) | opened a stream on `runId=undefined` (or threw an unhandled rejection) | stays in the boot state, follows nothing | Zod validation at the gateway; only reachable on a server bug |
| Stream event validation | any JSON object with a string `step` | the server's event union (Zod), unknown shapes ignored | the server already filters with the same schema, so nothing it sends is dropped |
| Impossible client-side form errors | text "invalide", confirm "booléen", multi-select "invalide" messages | not representable (typed input) | the inputs can no longer carry the wrong type; the two "not offered" refusals are kept |
| Focus after a form error | the error was written in place, focus stayed in the input | the form is re-rendered (typed value and checked boxes kept), focus is lost | errors are view-model state; only on server refusal / network failure |
| Completion flag write in restricted storage | `localStorage.setItem` threw → no redirect | `WebStorage` swallows the error → redirect still happens | foundation adapter behavior (see legacy bugs) |

## Legacy bugs noticed (kept unless stated)

- Polling never stops once started (`setInterval` without clear), even after the polled state shows every step done; it cannot detect completion (the persisted state has no `done`). Kept.
- A `null` polled state (no `setup-state.json` yet) resets the rows to 10 pending steps. Kept.
- In restricted storage (private mode quota), the completion write threw inside the SSE listener, so the page never redirected. The `WebStorage` adapter now swallows that error (deviation above).
- The page ignores the dashboard language preference and mixes French texts with English step labels / announcement. Kept (pinned `fr`).

## Verification

- `yarn verify`: typecheck (3 programs) + lint (0 errors, no warning in the new files) + format + **697 test files / 5731 tests passed**.
- `yarn build`: green; `dist/dashboard/setup.html` + `assets/setup-<hash>.js` (24 kB, 7.7 kB gzip) + the shared chunk.
- Coverage of `src/frontend/**`: 95.7 % statements, 95.4 % branches, 96.6 % functions, 95.9 % lines; the `setupWizard` module ≥ 98.9 % statements; only the `*.main.ts` composition roots are uncovered.
- Not checked in a browser: opening the page against a running server starts a real setup run on the machine.

## Seams left for other lots

- `animationFrames.ts` + `canvasSeam.ts` are reusable by lot 249 (`emberAvatarRenderer.js`, which mirrors the deleted setup renderer) and lot 253 (tribunal).
- `elementSeam.ts` (`hidden` / `disabled` / `dataset` toggles, `readFieldValues`) is reusable by form-heavy lots (252 settings).
- `eventStream.ts` is the only SSE client; no other page uses SSE today.
