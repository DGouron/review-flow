# Migrate the Tribunal 3D view to the Clean Architecture frontend

## Status: implemented

## Context

Lot 253 of the dashboard migration (master plan `docs/plans/244-frontend-clean-architecture-migration.plan.md`, shell contract `docs/plans/247-frontend-app-shell.plan.md`). The Tribunal view (spec 242, live 3D courtroom of an orchestrated review) is today seven browser modules — `tribunalCourtroom.js` (playback state machine), `tribunalPolling.js` (HTTP + 4 s poller), `tribunalView.js` (HTML), `tribunalCanvasRenderer.js` (canvas loop), `tribunalGeometry.js` (camera, projection, layout, hit-testing), `tribunalPortraits.js` (SVG medallions), `tribunalTranslations.js` — plus the tribunal part of the inline script of `src/dashboard/index.html` (`openTribunalForPr`, hearing selection, playback timer, polling start/stop, live badge).

The view is rebuilt as the `tribunal` module of `src/frontend`, plugged into the app shell through `src/frontend/main/slots/tribunal.slot.main.ts` and rendered into `#tribunal-section`, with **zero functional change**: same endpoints (`GET /api/tribunal?path=…`, `GET /api/tribunal/:jobId`), same realtime trigger (`state`), same texts (en/fr), same DOM ids, classes and `data-action`s, same canvas drawing. The legacy modules stay: `src/dashboard/index.html` is still the default page and uses them (lot 254 deletes them).

## Rules

### Live state and badge

- the live state of the selected project is read from `/api/tribunal?path=<project>`; the navigation shows the live dot when `hasActiveOrchestratedReview` is true
- it is read again on every realtime `state` message and when a project is opened outside the Tribunal view; nothing is read while no project is loaded (overview tab)
- a failed read keeps the previous live state

### Polling

- while the Tribunal view is shown, the hearing is refreshed at once then every 4 s; a refresh never overlaps the previous one
- a refresh reads the overview, then the target hearing (`/api/tribunal/<jobId>`), then renders the section
- the target hearing is the requested one when the overview still lists it, otherwise the overview's `defaultJobId`; without any, the section shows `No orchestrated hearing recorded on this project yet.`
- the playback restarts on the last statement when the hearing changes or while it is live; a closed hearing keeps its playback position
- polling stops when the hearing is not live, when no project is loaded, or when a refresh fails; it stops when another view is shown, and the canvas animation and playback timer stop with it
- opening a project while the Tribunal view is shown starts polling (no-op when it is already running)

### Opening a hearing from another view

- an `openTribunal` request `{ jobId, mrNumber }` targets that job; without a job it targets the hearing of that merge request number in the last read overview; then the Tribunal view is shown
- choosing another pull request in the header selector targets it and refreshes at once (an empty choice falls back to the default hearing)

### Header, banner and stepper

- the title reads `Tribunal — <Live hearing|Closed hearing> — <!n|#n>` (GitLab `!`, GitHub `#`) with the live dot for a live hearing, `Tribunal` without hearing
- the selector lists the overview hearings as `● ` (live) + reference + ` · ` + title, the shown (or default) hearing selected
- `Open PR detail` opens the merge request sheet of `<platform>-<projectPath>-<mrNumber>`
- a project in `single` review mode shows the single-session banner and `Open project settings`, which opens the project settings
- the four phases are `is-done` before the active phase and `is-active` on it

### Playback

- the cursor starts on the last statement; `←` / `→` step by one, bounded; a phase button jumps to its first statement and pauses
- `Play` restarts from the first statement when the cursor is on the last one; playing advances one statement every 2.4 s (1.2 s at `2×`) and pauses on the last one; the timer restarts on every render
- `Replay` goes to the first statement and plays when there are at least two
- clicking a transcript line moves the cursor to it and pauses

### Stage, voice dock and side panel

- the 3D stage is a `960×520` canvas; the 2D schematic lists one card per role (portrait, name, title, status pill, `provider / model · duration`); clicking a card or an avatar selects the role and opens the dossier
- the camera actions (`Auto-orbit`, `Reset camera`) only exist in 3D; `Reset camera` turns auto-orbit off and resets the framing without re-rendering
- the voice dock shows the speaker of the statement under the cursor: portrait, hearing clock (`mm:ss` since the start), name · title, recipients, tag, sound bars while playing, quote; otherwise the idle text
- the transcript lists the statements up to the cursor, newest first, the cursor one active; the tab reads `Court Transcript (<cursor>/<count>)`
- the dossier shows the selected role (first role by default): portrait, tagline, status, engine, duration, tokens · cost, sandbox tools and its statements
- under reduced motion the stage foot shows `Reduced motion active — 3D animation paused.`

### Canvas

- the drawing is identical to legacy: backdrop, floor grid and rings, topology links, active arcs, message packets, pedestals, gyro rings, medallions (portrait image once loaded, else a disc), voice equalizer, done tick and name plates `<name> · <badge>` in the current language
- the backing store follows the displayed box and the device pixel ratio (at most 2)
- drag orbits the camera, the wheel zooms, a click without drag on an avatar selects it, hovering an avatar shows the pointer cursor
- under reduced motion a single static frame is drawn (redrawn after a camera gesture) and no animation frame is requested
- every render rebuilds the canvas drawing (fresh camera, as legacy)

### Language

- every text has its en/fr legacy wording; switching language renders the section again (the canvas name plates follow)

## Scenarios

- live badge: {project `/repos/api` opened, queue view, overview live} → `GET /api/tribunal?path=%2Frepos%2Fapi` + badge `tribunalLive: true`
- realtime state: {`state` message} → overview read again
- overview tab: {overview tab selected, `state` message} → no read
- polling: {tribunal view shown, live hearing} → overview + hearing read + section rendered + read again after 4 s
- closed hearing: {tribunal view shown, closed hearing} → one read, no read after 4 s
- leaving: {queue view shown} → no read after 4 s, animation frame cancelled
- no hearing: {overview without hearings} → `No orchestrated hearing recorded on this project yet.`
- open from queue: {openTribunal `{ jobId: null, mrNumber: 4919 }`, overview lists `!4919`} → view `tribunal` + hearing `!4919` read
- choose pull request: {select change to job `gitlab:acme/app:4919`} → hearing of that job read and shown
- single mode: {overview `reviewMode: single`, click `Open project settings`} → project settings opened
- open detail: {click `Open PR detail`} → merge request sheet `gitlab-acme/app-4918` requested
- playback: {two statements, click `Play`, 2.4 s later} → cursor on the second statement, paused
- 2D schematic: {click `2D Schematic`, click the `lot:bugs` card} → dossier of `Sentinel`
- canvas: {3D stage, animation frame} → name plates `Dave · Greffe` (fr) and the frame loop running
- reduced motion: {reduced motion} → static frame, no animation frame requested, reduced-motion note
- language: {switch to `fr`} → `Compte-rendu d'audience`

## Out of Scope

- deleting the legacy modules (lot 254), any backend change, fixing the legacy camera reset on every render
