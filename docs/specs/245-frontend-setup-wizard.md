# Migrate the setup wizard page to the Clean Architecture frontend

## Status: implemented

## Context

Lot 245 of the dashboard migration (master plan `docs/plans/244-frontend-clean-architecture-migration.plan.md`). The setup wizard page (`/setup` → `/dashboard/setup.html`) is today `src/dashboard/setup.html` (a ~305-line inline module script) plus five browser modules: `setupWizard.js` (step rows and banners), `setupWizardStream.js` (SSE client and polling fallback), `setupWizardForms.js` (interactive answers), `setupWizardAvatar.js` (avatar state, wireframe geometry) and `setupWizardAvatarRenderer.js` (canvas animation loop). The page is isolated: it only shares `html.js` with the rest of the dashboard.

The page is rebuilt as the `setupWizard` module in `src/frontend`, served at the same URL by Vite, with **zero functional change**: same endpoints (`POST /api/setup/start`, `GET /api/setup/state`, `POST /api/setup/cancel`, `POST /api/setup/input`, SSE `GET /api/setup/events?runId=…`), same texts, same DOM ids and classes, same canvas drawing. The legacy page, its five modules and their unit tests are deleted.

## Rules

### Boot

- the page asks the server to start a setup run as soon as it opens; the shell shows the boot animation (`data-boot="pending"`) until a run is attached, then `data-boot="ready"`
- a run started by this tab is owned: its prompts are interactive
- a run already active elsewhere (`409`) is observed: the read-only notice `// SETUP DÉJÀ EN COURS dans un autre onglet` and the `Relancer le wizard` button appear, and no prompt is ever interactive
- the page follows the run's events through the SSE stream `/api/setup/events?runId=<runId>`
- when reduced motion is preferred, the shell carries `data-reduced-motion="true"`

### Step rows and banners

- the 10 steps are always listed in order (`dependencies` … `next-actions`) with their position `n/10`; a step without event is `pending`
- each step event replaces the row's status, message (the prompt for an awaiting step) and remediation
- banner events (`instructions`, `warning`, `resume`, `done`) are listed in arrival order and never become an 11th row
- `resume` shows `// REPRISE — Étape <position>/<total>` both as a banner and as the page heading; the heading keeps the last resume text shown
- `done` shows `// SETUP TERMINÉ`, `instructions` shows `// INSTRUCTIONS` and its lines, `warning` shows `// ATTENTION` and its message
- the screen reader region announces the step in progress, or else the last step that left `pending`, as `Step <n> of 10, <status>: <label>`, only when that step or its status changes

### Avatar

- the animated wireframe avatar replaces the step list when a 2D canvas is available and reduced motion is not preferred
- its state follows the latest event that matters: `in_progress` / `warning` → `working`, `succeeded` / `skipped` → `success`, `blocked` → `error`, `awaiting_input` → `listening`, `completed` → `celebrating`; nothing yet → `idle`
- the status line reads `// ÉTAT — <STATE>`
- each state keeps its stroke colour token, line width, rotation speed and breathing amplitude, and the icosahedron is projected exactly as before (tilt 0.5, distance 4, scale 0.28 × the smaller canvas side)
- the drawing loop stops before any redirect

### Answers

- when the latest event of an owned run awaits input, its form is shown in the step row (or under the avatar): text, confirm, choice or multi-select
- the answer is posted to `/api/setup/input` as `{ runId, kind, value }` with the value typed by kind (string, boolean, string, string list)
- a choice or a selection that is not among the offered options is refused before posting
- server refusals show `// SESSION EXPIRÉE — relancez le wizard` (`no-active-run`) or `// ENTRÉE REFUSÉE par le serveur`; a network failure shows `// ENVOI IMPOSSIBLE — vérifiez la connexion`
- the next event clears the error

### Stream loss, completion and relaunch

- the stream is closed on its `end` event or on an error, and never reopened
- when an owned run loses its stream before completion, the `// CONNEXION PERDUE` banner and the relaunch button appear and `/api/setup/state` is polled now and every 2 s; an observed run is polled once, silently
- a polled state replaces the displayed steps with the persisted outcomes; a failed poll changes nothing
- when the `done` event arrives, the stream is closed, `reviewflow.setup.completed` is written in local storage and the page goes to `/dashboard/` after 3 s (immediately when reduced motion is preferred)
- when another tab writes `reviewflow.setup.completed`, the page goes to `/dashboard/` immediately
- `Relancer le wizard` disables itself, asks the server to cancel the run (a failure is ignored) and reloads `/setup`

## Scenarios

- owned run: {start answers runId `run-1`} → stream opened on `/api/setup/events?runId=run-1` + `data-boot="ready"` + no read-only notice
- observed run: {start answers 409 with runId `run-1`} → read-only notice + relaunch visible + awaiting prompt shows no form
- progress: {events dependencies in_progress} → row 1 `IN PROGRESS` + announcement `Step 1 of 10, in progress: Dependencies`
- banners: {resume at 5/10, warning "Daemon already running"} → heading `// REPRISE — Étape 5/10` + banners resume then warning + 10 rows
- text answer: {add-project awaits text, user types `/home/u/api`} → POST `{ runId: "run-1", kind: "text", value: "/home/u/api" }`
- confirm answer: {secrets awaits confirm, user clicks `Confirmer`} → POST value `true`
- choice answer: {pipeline offers backend/frontend, user picks backend} → POST value `"backend"`
- multi-select answer: {pipeline offers solid/testing, both checked} → POST value `["solid","testing"]`
- choice not offered: {user picks `database`} → error `Le choix sélectionné ne fait pas partie des options proposées` + 0 POST
- session expired: {input answers 409 no-active-run} → error `// SESSION EXPIRÉE — relancez le wizard`
- stream lost (owner): {stream errors before done} → disconnect banner + relaunch + `/api/setup/state` polled now and every 2 s
- stream lost (observer): {stream ends before done} → one poll + no disconnect banner
- completion: {done event} → `reviewflow.setup.completed` written + `/dashboard/` after 3 s
- completion, reduced motion: {done event, reduced motion} → `/dashboard/` at once
- other tab completed: {storage key `reviewflow.setup.completed` changed} → `/dashboard/` at once
- relaunch: {click `Relancer le wizard`} → button disabled + POST `/api/setup/cancel` + `/setup`
- avatar: {canvas available, no reduced motion, events in_progress then blocked} → step list hidden + status `// ÉTAT — ERROR`
- reduced motion: {reduced motion} → step list shown, avatar hidden

## Out of Scope

- translating the page (it stays French with the legacy English step labels, statuses and announcement; the language preference is not applied)
- reconnecting the SSE stream, stopping the polling once the run is complete (legacy behaviors kept)
- any backend change

## Glossary

| Term | Definition |
|------|------------|
| owned run | The setup run started by this tab; its prompts are interactive |
| observed run | A setup run already active in another tab; displayed read-only |
| stream loss | The SSE stream ends or errors before the `done` event |
