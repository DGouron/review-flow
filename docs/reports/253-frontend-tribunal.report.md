# Tribunal 3D view — report

Spec: `docs/specs/253-frontend-tribunal.md` (implemented). Plan: `docs/plans/253-frontend-tribunal.plan.md`. Shell contract: `docs/plans/247-frontend-app-shell.plan.md`.

## Delivered

- **Module** `src/frontend/modules/tribunal/` (layers and suffixes of lot 244): entities (hearing read models, playback state machine, courtroom at the cursor, amphitheater geometry and camera, page session, gateway contracts), five use cases (`followTribunalProject`, `refreshTribunalLiveState`, `refreshTribunalHearing`, `openTribunalHearing`, `steerCourtroom`), HTTP + realtime gateways (Zod at the boundary), seven presenters, four views, three controllers (`tribunal` on `#tribunal-section`, `hearingPolling` — the 4 s poller —, `courtroomCanvas` — the drawing adapter), `tribunal.translations.ts` (legacy texts, `tribunal.*` keys), `tribunal.composition.ts`.
- **Slot** `src/frontend/main/slots/tribunal.slot.main.ts`: finds `#tribunal-section`, wraps `#tribunal-canvas` after each render, reads `prefers-reduced-motion` and `devicePixelRatio`, wires the `openTribunal` intent, the navigation, the badge, and the two cross-view gestures. `app.html` unchanged (the block had no inline handler).
- **Canvas split**: geometry / projection / layout / hit-testing are entities; every per-state visual (looks, rings, pedestals, packets, equalizer, done tick, name plates) is computed by `CourtroomFramePresenter` + `CourtroomAvatarPresenter` as **paint commands** (data); `CourtroomCanvasController` only keeps the loop bookkeeping (camera, pointer gesture, hovered role, portrait images, backing store) and replays the commands.

## Verification

- `yarn verify`: typecheck (3 programs) + lint (0 errors) + format + **776 test files / 6244 tests passed**.
- `yarn build`: green (`dist/dashboard/app.html` + `assets/app-<hash>.js`, 140 kB / 40 kB gzip).
- Coverage of the new code (`modules/tribunal`, `shared/canvas`, `paintCanvasSeam.ts`) by its tests: 99.3 % statements, 93.1 % branches, 100 % functions, 100 % lines. `shared/browser/browserPaintCanvas.ts` and the slot are not unit-tested (real DOM only).
- Acceptance test `src/tests/acceptance/frontend/253-frontend-tribunal.acceptance.test.ts`: 16 scenarios (one `describe` per spec rule) through the real `composeTribunal` with `FakeHttpServer`, `FakeRealtimeClient`, `ManualScheduler`, `FakeAnimationFrames` and a recording canvas.
- **Parity proven against the legacy modules** (scratch tests run before committing, not committed since frontend tests must not import `src/dashboard`): (1) 96 HTML renders (en/fr × 3 overviews × 4 hearings × 4 view states: 3D/2D, transcript/dossier, playing, reduced motion, single mode, GitHub, no events, no roles, unknown speaker, invalid accent color, escaping) are **string-identical** to `renderTribunalViewHtml`; (2) the canvas call sequence (every 2D call and style assignment, >1000 per frame) is **identical** to `mountTribunalCanvas` for 4 scenarios (reduced motion / animated, portraits loaded or not, auto-orbit, speaker or none, pixel ratio 2, odd box sizes); (3) 4 000 random playback operations give the same states as `tribunalCourtroom.js`. Mutation checks (one constant changed in the avatar presenter, one class in a view) made the comparison fail. Golden layout / projection / camera values from that run are pinned in `courtroomGeometry.test.ts`.
- Not verified in a real browser session (no browser available to the lot).

## Parity checklist

| Legacy behavior | Where now |
|-----------------|-----------|
| `/api/tribunal?path=` on realtime `state` and on project open outside the view; nav live dot | `refreshTribunalLiveState` + `tribunal.controller` → `navigationBadges.publish({ tribunalLive })` |
| 4 s poller (immediate tick, no overlap, stops on `false`, start no-op while running), started on the Tribunal view and on project open in it, stopped (with canvas and play timer) on another view | `hearingPolling.controller` + `tribunal.controller` (`navigation.subscribe`) |
| Overview → target (requested if still listed, else default) → hearing → playback reset when the job changes or while live; failure → stop | `refreshTribunalHearing` |
| `openTribunalForPr(jobId, mrNumber)` then show the view | `intents.openTribunal` → `openTribunalHearing` → `navigation.show('tribunal')` |
| PR selector `change` (`value || null`) → immediate refresh | `tribunal-select-pr` change delegation → `steerCourtroom` + refresh |
| Header, single-mode banner, stepper, playback bar, stage, 2D schematic, voice dock, transcript (newest first), dossier, reduced-motion note | presenters + views (markup identical) |
| Play timer 2.4 s / 1.2 s restarted on every render, one statement per tick | `tribunal.controller` `syncPlayTimer` (`scheduler.every`) |
| All `tribunal-*` click actions; `tribunal-reset-camera` without render | `tribunal.controller` click delegation → `steerCourtroom` |
| Canvas: backdrop, floor, topology, arcs, packets, pedestals, rings, medallions (portrait or disc), equalizer, done tick, name plates with localized badge, DPR ≤ 2 backing store, drag orbit, wheel zoom, click select, hover cursor, reduced motion single frame, fresh camera per render | `courtroomFrame` / `courtroomAvatar` presenters + `courtroomCanvas.controller` |
| `open-history` (`data-mr-id`) / `open-settings` | `TribunalCrossViewPorts` (slot: `intents.openMergeRequestDetail` / click on `#open-settings-modal-btn`) |

## Deviations (all conservative, documented)

| Topic | Legacy | Now | Why |
|-------|--------|-----|-----|
| Language switch | the section kept the old language until the next render | the section (and canvas plates) re-render on `language` | shell contract ("Render again on `ports.language.subscribe`"), spec 242 "live FR/EN switching" |
| Section writes | `innerHTML` rewritten on every render | `setHtmlIfChanged` (foundation patch helper): unchanged markup keeps its nodes (an open PR selector is no longer closed by the 4 s poll) | frontend rule; the canvas drawing is still rebuilt on every render |
| Off-view render | a poll finishing after leaving the view re-mounted the canvas loop on a hidden view | an off-view render (language switch, late poll) writes the HTML but starts no canvas loop / play timer | no hidden rAF loop; invisible to the user |
| Fetch init | `{ cache: 'no-store' }` | foundation `FetchHttpClient` (no cache option) | the server already answers `cache-control: no-store` |
| Reduced motion mount | two identical static frames (mount + `update({ autoOrbit })`) | one | same pixels |
| Navigation label / CTA keys | `shell.view.tribunal`, `tribunal.cta` in the tribunal dictionary | not in `tribunal.translations.ts` | the shell owns `shellNavigation.view.tribunal`; the CTA belongs to the queue / PR detail lots (`'3D Hearing'` / `'Audience 3D'`) |

## Legacy bugs noticed (kept)

- The camera (drag orbit, zoom) is reset on **every render**: every 4 s poll of a live hearing, every playback tick and every click, because the canvas is re-mounted with a default camera.
- `refreshTribunalSection` swallows every error and returns `false`, so a single transient network failure **stops polling** until the view is re-entered (the poller's "retry on next tick" catch is dead code).
- `Reset camera` does not re-render: the `Auto-orbit` button keeps `aria-pressed="true"` until the next render.
- Without a layout box (`getBoundingClientRect` width 0), the backing store doubles every frame at DPR 2 (`canvas.width` is reused as the CSS width).
- Persona title, tagline and the `Tribunal` title prefix stay French / untranslated in English (`titleEn`, `voiceTaglineEn` exist in the payload but are unused).
## Shared pieces and foundation files

| Path | Purpose |
|------|---------|
| `src/frontend/shared/foundation/paintCanvasSeam.ts` (new) | `PaintContext<Image>` (2D slice: gradients, shadows, alpha, ellipse, round rect, images, text), `InteractiveCanvas<Image>` (box, cursor, pointer / wheel listeners), `ImageLoader<Image>` |
| `src/frontend/shared/canvas/paintCommand.ts`, `paintRecorder.ts`, `paintReplay.ts` (new) | 2D calls as data (generic image reference), a recorder mirroring the context API, the replay onto a `PaintContext` — reusable by any animated canvas (e.g. the Ember avatar) |
| `src/frontend/shared/browser/browserPaintCanvas.ts` (new) | `BrowserInteractiveCanvas` (`HTMLCanvasElement`, non-passive wheel) and `BrowserImageLoader` (`Image`) |
| `src/frontend/shared/shell/viewSlot.ts` (**edited, additive**) | `OpenMergeRequestDetailRequest` + `ShellIntents.openMergeRequestDetail` |
| `src/frontend/main/appShell.main.ts` (**edited, additive**) | creates the `openMergeRequestDetail` intent channel |
| `src/tests/builders/tribunalHearing.builder.ts` (**edited, additive**) | payload variations: `withMergeRequestNumber`, `closed`, `withEvents`; overview `inSingleMode`, `withoutActiveReview`, `withNoHearings`, `withHearing` |

`canvasSeam.ts` and the other foundation files are untouched. Test support added: builders `src/tests/builders/frontend/{tribunalHearing,tribunalOverview,hearingEvent}.builder.ts`, stubs `src/tests/stubs/frontend/{tribunal,recordingPaintCanvas}.stub.ts`, helper `src/tests/helpers/frontend/tribunalHarness.ts`.

## Seams left for other lots

- **249 (PR detail)**: subscribe to `ports.intents.openMergeRequestDetail` and open `#mr-sheet` on `mergeRequestId` (legacy `open-history` → `openMrSheet(encodeURIComponent(mrId))`). Until then `Open PR detail` in the Tribunal does nothing in `app.html`. Also: legacy `setActiveView('tribunal')` closed the side drawer — that belongs to 249 (`navigation.subscribe`).
- **252 (settings)**: `Open project settings` in the single-mode banner clicks `#open-settings-modal-btn` (legacy `open-settings` ran the same `openSettingsModal`), so the settings slot must handle clicks on that button.
- **248 / 249**: `intents.openTribunal.request({ jobId, mrNumber })`; provide your own CTA label (legacy `tribunal.cta`).
- **254**: delete `src/dashboard/modules/tribunal*.js`, their tests in `src/tests/units/dashboard/modules/`, and `src/tests/factories/tribunalHearing.factory.ts` (legacy tests only).
- Lint warnings left in the new files (size limits, tracked debt like the rest of the repo): long presenter / controller methods and `max-params` on paint helpers that mirror the 2D API.
