# Tribunal 3D view — plan

## Status: implemented

Spec: `docs/specs/253-frontend-tribunal.md`. Master plan: `docs/plans/244-frontend-clean-architecture-migration.plan.md` (lot 253). Shell contract: `docs/plans/247-frontend-app-shell.plan.md`. Base branch: `master`.

## Module `src/frontend/modules/tribunal/`

| Layer | Files | Role |
|-------|-------|------|
| entities | `tribunalHearing.ts` | overview, hearing summary, hearing, role, persona, event types (read models) |
| | `hearingPlayback.ts` | playback state machine (cursor, play, speed, phase jump, replay, step, select) — legacy `tribunalCourtroom.js` |
| | `courtroom.ts` | courtroom of a hearing at a cursor: active event, speaker, arcs, visible events, counts |
| | `courtroomGeometry.ts` | amphitheater positions, links, camera (orbit, zoom), projection, layout with name plate collisions, arc points, hit-testing — legacy `tribunalGeometry.js` |
| | `tribunalSession.ts` | page state: project, overview, hearing, target job, playback, mode, side tab, selected role, auto-orbit |
| | `tribunal.gateway.ts` | `TribunalGateway` (overview, hearing) and `TribunalLiveEventsGateway` (`state`) contracts |
| usecases | `followTribunalProject` | project selection → tracked project path, whether to refresh |
| | `refreshTribunalLiveState` | overview of the tracked project |
| | `refreshTribunalHearing` | overview → target hearing → playback reset rule; answers whether polling goes on |
| | `openTribunalHearing` | `openTribunal` request → target job |
| | `steerCourtroom` | every courtroom gesture (mode, tab, role, phase, step, event, play, speed, replay, orbit, camera reset, play tick, pull request choice) |
| gateways | `tribunal.http.gateway.ts` | `/api/tribunal?path=…`, `/api/tribunal/:jobId`, Zod at the boundary |
| | `tribunalLiveEvents.realtime.gateway.ts` | realtime `state` |
| presenters | `tribunalPage.presenter.ts` | session → page view model (header, banner, stepper, playback, canvas scene), composing the two below |
| | `tribunalStage.presenter.ts`, `tribunalSidePanel.presenter.ts` | stage (canvas or 2D schematic, voice dock) and side panel (transcript, dossier) |
| | `hearingText.presenter.ts` | shared words and formats (reference, duration, tokens, hearing clock, role names, tags, statuses) |
| | `tribunalPortrait.presenter.ts` | portrait view model (sanitized color, body fallback, ids) |
| | `courtroomFrame.presenter.ts` | one canvas frame as paint commands + hit areas (backdrop, floor, topology, packets, name plates) — legacy `tribunalCanvasRenderer.js` `renderFrame` |
| | `courtroomAvatar.presenter.ts` | one avatar's pedestal, gyro rings, medallion, equalizer and done tick as paint commands |
| viewModels | `tribunalPage.viewModel.ts`, `tribunalPortrait.viewModel.ts`, `courtroomFrame.viewModel.ts` | |
| views | `tribunalPage.view.ts`, `tribunalStage.view.ts`, `tribunalSidePanel.view.ts`, `tribunalPortrait.view.ts` | legacy markup verbatim |
| controllers | `tribunal.controller.ts` | mounts on `#tribunal-section`: shell ports, polling, play timer, `data-action` click/change delegation |
| | `hearingPolling.controller.ts` | the 4 s poller (no overlap, stops on `false`) — legacy `createTribunalPoller` |
| | `courtroomCanvas.controller.ts` | drawing adapter: animation-frame loop, backing store, pointer/wheel gestures, portrait images; replays the frame presenter's commands |

## Shared pieces (new files)

- `src/frontend/shared/foundation/paintCanvasSeam.ts` — the 2D context slice the courtroom paints with (gradients, shadows, alpha, ellipse, round rect, images, text), the interactive canvas port (box, cursor, pointer and wheel listeners) and the image loader port. New file: `canvasSeam.ts` stays stroke-only.
- `src/frontend/shared/canvas/paintCommand.ts`, `paintRecorder.ts`, `paintReplay.ts` — 2D calls recorded as data (generic over an image reference) and replayed onto a `PaintContext`: presenters compute frames, the drawing controller only replays.
- `src/frontend/shared/browser/browserPaintCanvas.ts` — `HTMLCanvasElement` adapter of that port and the `Image` loader.
- `src/frontend/shared/shell/viewSlot.ts` + `src/frontend/main/appShell.main.ts` — additive: `intents.openMergeRequestDetail` (`{ mergeRequestId }`), requested by `Open PR detail`; lot 249 subscribes and opens `#mr-sheet` (legacy `openMrSheet`).

## Slot

`tribunal.slot.main.ts` finds `#tribunal-section`, wraps `#tribunal-canvas` after each render, reads `prefers-reduced-motion` and the device pixel ratio, and bridges `Open project settings` to the header `#open-settings-modal-btn` (legacy `open-settings` called the same `openSettingsModal`).

## Parity checks

- the HTML view and the canvas frame were compared call by call / string by string against the legacy modules (scratch test, not committed) on several states; golden values are pinned in the unit tests
- legacy unit tests (`src/tests/units/dashboard/modules/tribunal*.test.ts`) are the checklist, ported to the layer that owns each behavior

## Tests

- acceptance `src/tests/acceptance/frontend/253-frontend-tribunal.acceptance.test.ts` (real `composeTribunal`, fake HTTP / realtime / scheduler / frames / canvas)
- units mirrored under `src/tests/units/frontend/modules/tribunal/`; builders in `src/tests/builders/frontend/` (`TribunalHearingBuilder`, `TribunalOverviewBuilder`); payloads from the existing `src/tests/builders/tribunalHearing.builder.ts`
