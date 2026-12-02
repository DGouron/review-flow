# Frontend foundation — plan

## Status: implemented

Spec: `docs/specs/244-frontend-foundation.md`. Master plan: `docs/plans/244-frontend-clean-architecture-migration.plan.md`.

## Steps

1. Toolchain — `vite` devDependency (already in the lockfile through Vitest, no new download), `vite.config.ts`, `src/frontend/tsconfig.json` + `tsconfig.tests.json`, root `tsconfig.json` exclusions, `package.json` scripts, `.oxfmtrc.json` override.
2. Test data base — `src/tests/builders/entityBuilder.ts` (product-owner decision: builders, not factories).
3. Foundation kernel, TDD per file: `html`, `domSeam` + `domPatch`, `actionDelegation`, `scheduler`, `httpClient` + `fetchHttpClient`, `realtimeClient` + `webSocketRealtimeClient` + `browserSocket`, `translator`, `browserStorage` + `webStorage`, `useCase`, `presenter`.
4. Reference slice `serverStatus`, double loop: acceptance test RED → entities → use case → presenter → view → gateways → controller → composition → acceptance GREEN.
5. Preview page `src/frontend/app.html` + composition root `src/frontend/main/app.main.ts`.
6. Serving — `src/main/dashboardStaticRoots.ts` (tested) wired in `routes.ts`.
7. Guardrails — `.oxlintrc.json` overrides, `src/tests/units/architecture/frontendArchitecture.test.ts`, coverage thresholds on `src/frontend/**`.

## Build and serving

| Command | What happens |
|---------|--------------|
| `yarn build` | `tsc` (server) → `tsc-alias` → `copyAssets.mjs` (legacy `src/dashboard` → `dist/dashboard`) → `vite build` (`src/frontend` → `dist/dashboard`, `emptyOutDir: false`, only `dist/dashboard/assets/` is cleaned) |
| `yarn dev` | `predev` runs `vite build` once, then `tsx watch` starts the server. `/dashboard/` serves `src/dashboard` first (legacy stays live, as today), then `dist/dashboard` (preview page + bundles) |
| `yarn dev:frontend` | `vite build --watch`, in a second terminal, to rebuild the preview page on every change while `yarn dev` runs (reload the browser) |
| `yarn typecheck` | root `tsc --noEmit` (server, Node types) + `tsc -p src/frontend/tsconfig.json` (DOM, no Node types) + `tsc -p src/frontend/tsconfig.tests.json` (frontend tests, Vitest globals) |

Served at `/dashboard/app.html`. Legacy CSS is linked with `vite-ignore` so Vite leaves `styles.css` / `shell.css` untouched and the browser loads the legacy copies.

### Registering a page (lots 245, 246, 254)

1. Add `src/frontend/<page>.html` (copy `app.html`: legacy CSS links with `vite-ignore`, one `<script type="module" src="./main/<page>.main.ts">`).
2. Add `src/frontend/main/<page>.main.ts` — the only place that instantiates (foundation adapters, module compositions).
3. Add the entry to `pages` in `vite.config.ts`: `<page>: resolve(frontendRoot, '<page>.html')`.
4. Delete the legacy `src/dashboard/<page>.html` in the same PR: in `yarn dev`, `src/dashboard` is served first and would shadow the new page; in the build, Vite overwrites the copied legacy file.

## Reference slice — the pattern every lot copies

```
src/frontend/
├── app.html                                         # Vite entry (legacy CSS, vite-ignore)
├── main/app.main.ts                                 # composition root: foundation adapters + composeServerStatus(...).mount(root)
├── shared/foundation/                               # kernel (see spec)
└── modules/serverStatus/
    ├── serverStatus.composition.ts                  # composeServerStatus(deps) → controller; deps = foundation ports only
    ├── serverStatus.translations.ts                 # { en: {...}, fr: {...} }, keys prefixed `serverStatus.`
    ├── entities/
    │   ├── serverStatus.ts                          # types (readonly, null not undefined)
    │   ├── serverStatus.gateway.ts                  # contract: fetchStatus(): Promise<ServerStatus>
    │   └── serverStatusEvents.gateway.ts            # contract: onStatusChanged(listener): unsubscribe
    ├── usecases/
    │   └── loadServerStatus.usecase.ts              # implements UseCase<void, Promise<Reading>>
    └── interface-adapters/
        ├── gateways/
        │   ├── serverStatus.http.gateway.ts         # HttpClient + Zod validation of the server payload
        │   └── serverStatusEvents.realtime.gateway.ts  # RealtimeClient.subscribe('state', …)
        ├── presenters/serverStatus.presenter.ts     # implements Presenter<Reading, ViewModel>, owns Translator
        ├── viewModels/serverStatus.viewModel.ts     # plain readonly data
        ├── views/serverStatus.view.ts               # (viewModel) => SafeHtml via html``, no logic, no DOM
        └── controllers/serverStatus.controller.ts   # mount(root: ViewRoot): unmount — delegateActions, setHtmlIfChanged, Scheduler

src/tests/
├── acceptance/frontend/244-frontend-foundation.acceptance.test.ts   # slice test: real composition, fake fetch, fake realtime, manual clock, FakeViewRoot
├── units/frontend/…                                 # mirrors src/frontend
├── builders/entityBuilder.ts                        # base of every builder
├── builders/frontend/<subject>.builder.ts           # ServerStatusBuilder, ApiStatusPayloadBuilder
├── stubs/frontend/                                  # FakeViewRoot, ManualScheduler, FakeRealtimeClient, Stub<Module>Gateway
├── helpers/frontend/flushPendingWork.ts             # await before asserting async renders
└── units/architecture/frontendArchitecture.test.ts  # suffixes, module sealing, no window.X =, no inline on…=
```

### How each layer is tested

| Layer | Test | Doubles |
|-------|------|---------|
| use case | state of the returned value | `Stub<Module>Gateway` classes implementing the contract (never `vi.fn()` for gateways) |
| presenter | the view model, through a real `DictionaryTranslator` with the module dictionary, in `en` and `fr` | none |
| view | substrings of `view(viewModel).toString()`, escaping included | none |
| http gateway | the returned entity / the rejection | `FetchHttpClient` over an injected fake `fetch` returning real `Response` objects (Node global) |
| realtime gateway | listener calls | `FakeRealtimeClient` (`emit(message)`) |
| controller | `root.innerHTML` and gateway call counts, after `await flushPendingWork()` | `FakeViewRoot` (`clickAction(name, dataset)`, `dispatch(type, target)`), `ManualScheduler` (`advanceBy(ms)`), stub gateways, real use case + presenter |
| slice (acceptance) | `root.innerHTML` | the real `compose<Module>()` with `FetchHttpClient(fakeFetch)`, `FakeRealtimeClient`, `ManualScheduler`, `DictionaryTranslator` |

Controllers only touch the DOM through the foundation seam (`ViewRoot`, `ActionRoot`, `ActionElement` in `domSeam.ts`): real elements satisfy it structurally (checked by `tsc` in `app.main.ts`), Node fakes satisfy it in tests. **No DOM library** (no happy-dom / jsdom). When a lot needs more DOM (input values, focus, keyboard), it widens the seam in `shared/foundation/domSeam.ts` with a test and extends `FakeViewRoot`; if the seam starts re-implementing the DOM, the lot stops and proposes happy-dom to the orchestrator instead.

### Cross-cutting services

- **HTTP**: modules receive `HttpClient` (port). `app.main.ts` builds one `FetchHttpClient((url, init) => window.fetch(url, init))` (bound call: an unbound `fetch` throws "Illegal invocation").
- **Realtime**: one `WebSocketRealtimeClient` per page, built in the `.main.ts` (`ws://${location.host}/ws`, `openBrowserSocket`, the page scheduler), passed to each composition as `RealtimeClient`; `.main.ts` calls `connect()` once after mounting. Modules subscribe through a `*.realtime.gateway.ts` by message `type`; connection status (lot 247) uses `onConnectionChange`.
- **Scheduler**: one `BrowserScheduler` per page, passed as `Scheduler`; controllers call `every()` / `after()` and keep the returned cancel functions for `unmount`; `now()` replaces `Date.now()` so elapsed times are testable.
- **Translations**: each module owns `<module>.translations.ts` (keys prefixed by the module name, `en` and `fr` both filled); the `.main.ts` merges them into one `DictionaryTranslator` (it throws on a duplicate key) and hands it to compositions; only presenters translate.
- **Storage**: `WebStorage(window.localStorage)` built in `.main.ts`, used through a `*.storage.gateway.ts`; legacy keys (`review-flow-*`) are kept as is.
- **State**: in use cases or a small store owned by the composition; never module-level mutable variables in views or controllers.

## Risks

- The seam approach for controllers is unproven on form-heavy pages (lot 245) and keyboard navigation (lot 248).
- `zod` makes the preview bundle 89 kB (26 kB gzip); acceptable on localhost, to revisit if pages multiply (`zod/mini`).
