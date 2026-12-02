# Frontend foundation — report

Spec: `docs/specs/244-frontend-foundation.md` (implemented). Plan and pattern: `docs/plans/244-frontend-foundation.plan.md`.

## Delivered

- **Toolchain**: Vite multi-page build of `src/frontend` into `dist/dashboard/` after the legacy copy (`emptyOutDir: false`, only `dist/dashboard/assets/` is cleaned); `src/frontend/tsconfig.json` (DOM, bundler resolution, no Node types) and `tsconfig.tests.json` (frontend tests); root `tsconfig.json` excludes `src/frontend` and `src/tests/**/frontend`; `yarn typecheck` runs the three programs.
- **Foundation kernel** (`src/frontend/shared/foundation/`): `html` / `trustedHtml` / `escapeHtml` / `sanitizeHttpUrl`, `domSeam` + `setHtmlIfChanged`, `delegateActions`, `Scheduler` + `BrowserScheduler`, `HttpClient` + `FetchHttpClient`, `RealtimeClient` + `WebSocketRealtimeClient` + `openBrowserSocket`, `Translator` + `DictionaryTranslator` + `parseLanguage`, `BrowserStorage` + `WebStorage`, `UseCase`, `Presenter`.
- **Reference slice** `modules/serverStatus` across every layer, mounted by `main/app.main.ts` in the preview page `/dashboard/app.html` (version readout from `/api/status`, refreshed every 5 s, on realtime `state`, and on a `data-action` button).
- **Serving**: `src/main/dashboardStaticRoots.ts` — from the build, one root `dist/dashboard`; from the sources (`yarn dev`), `src/dashboard` first then `dist/dashboard`.
- **Guardrails**: oxlint overrides (browser env, server/legacy/relative imports banned in `src/frontend`, layer import rules for entities and use cases, browser globals banned outside controllers / foundation / main), `frontendArchitecture.test.ts` (layer suffixes, module sealing, no `window.X =`, no inline `on…=`, self-tested and non-vacuous), per-glob coverage thresholds on `src/frontend/**`.
- **Test data**: `src/tests/builders/entityBuilder.ts` (+ `Mutable<T>` for readonly entities), builders in `src/tests/builders/frontend/`.

## Verification

- `yarn verify`: typecheck (3 programs) + lint (0 errors) + format + **679 test files / 5672 tests passed** (baseline before the lot: 660 / 5577).
- `yarn build`: green; `dist/dashboard/` holds the legacy files plus `app.html` and `assets/app-<hash>.js` (89 kB, 26 kB gzip).
- Coverage of `src/frontend/**`: 94.6 % statements, 92.8 % branches, 98.7 % functions, 94.6 % lines (only `main/app.main.ts` is uncovered).
- Serving checked with `@fastify/static` + `dashboardStaticRoots` on both layouts (`dist/main`, `src/main`): `/dashboard/`, `index.html`, `stats.html`, `setup.html`, `styles.css`, `app.html` and the bundle all answer 200.
- The probes used to prove the guardrails bite (a module importing another, `window.probe =`, `onclick=`, a file without suffix, `document` / `fetch` in entities, server imports) were removed.

## Decisions and deviations

| Topic | Decision | Why |
|-------|----------|-----|
| Controller tests | DOM seam (`ViewRoot`, `ActionRoot`, `ActionElement`) + Node fakes, **no happy-dom** | Only `vite` is approved; the seam is enough for the reference slice. Lots needing richer DOM widen the seam or escalate |
| Dev story | `predev` builds the frontend once; `yarn dev:frontend` (`vite build --watch`) rebuilds; no Vite dev server | No proxy / middleware dependency, the server stays the single origin for `/api` and `/ws` |
| `routes.ts` | static `root` is now an array from `dashboardStaticRoots()` | Needed for `yarn dev` to serve the preview page; the production layout is unchanged (one root) |
| `.oxfmtrc.json` | `embeddedLanguageFormatting: off` for `src/frontend/**` and `src/tests/**/frontend/**` | oxfmt reflowed `html\`` templates, inserting whitespace between tags (visible gaps between inline elements, broken markup parity) |
| Frontend test location | every frontend test file under a `frontend/` folder of `src/tests` | Lets the root (Node) program exclude them and the DOM program include them |
| HTTP client | returns `{ status, ok, body }`, never throws on HTTP errors | Legacy flows read error bodies; each gateway decides |
| Realtime client | no `send()` in the port | Legacy only sends the keep-alive ping, which the client owns |
| Test data | builders, not factories (product-owner decision relayed by the orchestrator) | — |

No new dependency besides `vite` (`^7.3.5`, already resolved in `yarn.lock` through Vitest — lockfile unchanged). `zod` (existing dependency) is used in frontend gateways.

## Legacy behaviors kept on purpose (signalled, not fixed)

- WebSocket URL is hard-coded `ws://${location.host}/ws` (index.html:384): it breaks behind HTTPS (mixed content). The preview composition root keeps it for parity.
- `connectWebSocket` only skips when the socket is **open**; a call while a socket is still connecting opens a second one. Kept in `WebSocketRealtimeClient.connect()`.
- `t()` (i18n.js) returns the key when the current language lacks it, with no fallback to English. Kept in `DictionaryTranslator`.

## Open risks / seams for later lots

- The DOM seam is unproven on form-heavy (245) and keyboard-driven (248) pages; widening it is allowed, re-implementing the DOM is not — escalate for happy-dom instead.
- In `yarn dev`, a migrated page whose legacy HTML still exists in `src/dashboard` is shadowed: each page lot deletes its legacy HTML in the same PR.
- `zod` weighs most of the preview bundle; consider `zod/mini` if several pages ship.
- The preview page was verified by build output and HTTP serving, not in a real browser session.
- `@vitest/coverage-v8` (4.0.18) and `vitest` (4.1.11) versions differ (pre-existing warning on `coverage`).
