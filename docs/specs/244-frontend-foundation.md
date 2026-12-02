# Frontend foundation for the dashboard migration

## Status: implemented

## Context

The dashboard (`src/dashboard`) is untyped browser JavaScript driven by a 4,358-line inline script. The master plan (`docs/plans/244-frontend-clean-architecture-migration.plan.md`) migrates it, page by page (Strangler Fig), to TypeScript vanilla built by Vite under `src/frontend`, in Clean Architecture. This lot builds what every later lot (245 to 254) relies on: the toolchain, the frontend kernel (`src/frontend/shared/foundation`), the guardrails, an empty preview page and one reference slice. It migrates no feature: the legacy dashboard keeps working at the same URLs.

## Rules

### Toolchain

- `yarn build` compiles the server, copies the legacy dashboard into `dist/dashboard/`, then Vite builds `src/frontend` into the same `dist/dashboard/`; neither step deletes the other's files
- Vite only empties its own `dist/dashboard/assets/` folder before writing hashed bundles there
- `yarn typecheck` checks the server (root `tsconfig.json`, which excludes `src/frontend` and the frontend tests), the frontend code (`src/frontend/tsconfig.json`: DOM lib, no Node types) and the frontend tests (`src/frontend/tsconfig.tests.json`)
- frontend imports use the `@/` alias with the `.js` extension, resolved by tsc, Vite and Vitest alike
- `yarn dev` builds the frontend once, then serves the legacy dashboard from `src/dashboard` as today; files missing there (the preview page and its bundles) are served from `dist/dashboard`
- `yarn dev:frontend` rebuilds the frontend on every change while `yarn dev` runs

### Foundation kernel

- the `html` tagged template escapes every interpolated value (`&`, `<`, `>`, `"`, `'`) exactly like legacy `escapeHtml`; `null`, `undefined` and `false` render nothing; arrays render each item; nested `html` fragments and `trustedHtml` are not escaped again
- `sanitizeHttpUrl` keeps only `http:` and `https:` URLs (relative URLs resolve against the page origin) and returns `#` otherwise, like legacy
- `setHtmlIfChanged` writes `innerHTML` only when the markup differs from the last write, like legacy `domPatch.js`, so focus and in-flight clicks survive polling
- `delegateActions` binds one listener on a root; an event whose target sits inside an element carrying `data-action="<name>"` runs the handler registered for `<name>` with that element; unknown actions are ignored; the returned function unbinds
- the HTTP client wraps an injected `fetch`, sends and parses JSON, and returns `{ status, ok, body }` without throwing on HTTP errors; network failures reject
- the realtime client opens the WebSocket on `connect()`, ignores `connect()` while open, resets its attempt counter on open, dispatches each JSON message to the subscribers of its `type`, ignores unparsable messages, retries 3 s after a close up to 10 times, sends `{"type":"ping"}` every 30 s while open, and stops retrying when the socket cannot even be created — the legacy `connectWebSocket` behavior
- the scheduler runs repeated and delayed tasks and gives the current time; every task can be cancelled; tests drive it with a manual clock
- the translator returns the text of a key in the current language, replaces `{{name}}` placeholders, returns the key itself when the text is missing, switches language at runtime, and refuses two dictionaries declaring the same key
- the browser storage reads, writes and removes string values and never throws (restricted browsers answer `null` and drop writes)
- `UseCase<Input, Output>` and `Presenter<Input, ViewModel>` are the contracts use cases and presenters implement

### Guardrails

- `src/frontend` never imports server code (`@/modules`, `@/shared`, `@/main`, `@/frameworks`, …) nor the legacy dashboard (`@/dashboard`)
- module entities never import use cases, interface adapters or composition; use cases never import interface adapters or composition
- entities, use cases, presenters, view models, views and gateways never touch browser globals (`document`, `window`, `fetch`, `WebSocket`, `localStorage`, timers…); only controllers, the foundation and the composition roots do
- every module file carries its layer suffix in its layer folder; a module never imports another module
- no `window.X =` assignment and no inline `on…=` handler in `src/frontend`
- coverage thresholds (80 %) apply to `src/frontend/**`
- frontend tests live under a `frontend/` folder of `src/tests` (`units/frontend`, `acceptance/frontend`, `stubs/frontend`, `builders/frontend`, `helpers/frontend`) so they are type-checked with the DOM configuration
- test data is built with builders extending `EntityBuilder` (`src/tests/builders/`): realistic defaults, one `withX()` per variation, a deep copy on each `build()`; no new `*.factory.ts`
- the formatter never reflows `html` templates in `src/frontend` (embedded formatting off), so markup whitespace stays as written

### Preview page and reference slice

- `/dashboard/app.html` is served by the build, loads the legacy `styles.css` and `shell.css`, and is linked from nowhere in the legacy UI
- it shows the server status readout: the running version, an update notice when one is available, or an unreachable notice
- the readout refreshes every 5 s, on each realtime `state` message, and when the reader clicks the refresh button

## Scenarios

- escape: {html`<b>${'<script>&"\''}</b>`} → `<b>&lt;script&gt;&amp;&quot;&#39;</b>`
- nothing: {html`${null}${undefined}${false}`} → ``
- nested fragment: {html`<ul>${['a', '<b>'].map((item) => html`<li>${item}</li>`)}</ul>`} → `<ul><li>a</li><li>&lt;b&gt;</li></ul>`
- unsafe url: {sanitizeHttpUrl("javascript:alert(1)")} → `#`
- unchanged markup: {same markup written twice} → second write skipped
- delegated click: {click on a span inside `<button data-action="refresh">`} → `refresh` handler runs with the button
- unknown action: {click inside `data-action="unknown"`} → no handler runs
- http error: {GET answers 503 `{"error":"down"}`} → `{ status: 503, ok: false, body: { error: "down" } }`
- reconnect: {socket closes 3 times} → 3 reconnections, each 3 s after the close
- give up: {socket closes 11 times without opening} → 10 reconnections, then none
- ping: {socket open for 60 s} → 2 pings sent
- translation: {fr, key `status.version` = `Version {{version}}`, version 4.0.1} → `Version 4.0.1`
- missing translation: {key `unknown.key`} → `unknown.key`
- duplicate key: {two dictionaries declare `status.title`} → reject "Duplicate translation key: status.title"
- restricted storage: {localStorage throws} → read `null`, write ignored
- status loaded: {`/api/status` answers version 4.0.1, no update} → readout `v4.0.1`
- update available: {version 4.0.1, latest 4.1.0} → readout `v4.0.1` + `Update available: v4.1.0`
- server unreachable: {`/api/status` fails} → readout `Server unreachable`
- polling: {readout mounted, 5 s elapse} → status fetched again
- realtime refresh: {realtime `state` message} → status fetched again
- manual refresh: {click on `data-action="refresh-server-status"`} → status fetched again
- french: {language fr} → `Serveur injoignable`
- architecture breach: {a module file without layer suffix, a module importing another, a `window.foo =`} → architecture test fails

## Out of Scope

- migrating any legacy page, module or translation key (lots 245 to 253)
- replacing `index.html` by the preview page (lot 254)
- a Vite dev server with hot reload and proxies (the build watch is enough for now)
- any backend route, WebSocket message or presenter change

## Glossary

| Term | Definition |
|------|------------|
| foundation | `src/frontend/shared/foundation`: the frontend kernel every module builds on |
| preview page | `/dashboard/app.html`, the future index page, built by Vite and linked from nowhere until lot 254 |
| reference slice | The `serverStatus` module, implemented across every layer so later lots copy its shape |
| DOM seam | The narrow structural interfaces (`ViewRoot`, `ActionRoot`, `ActionElement`) through which controllers touch the DOM, so they run under Node in tests |
