# Frontend cutover — report

Spec: `docs/specs/254-frontend-cutover.md` (implemented). Plan: `docs/plans/254-frontend-cutover.plan.md`. Master plan: `docs/plans/244-frontend-clean-architecture-migration.plan.md` (now `implemented`).

## Delivered

| Step | What |
|------|------|
| Swap | `src/frontend/app.html` → `src/frontend/index.html` (Vite page `index`), served at `/dashboard/` and `/dashboard/index.html`. `/dashboard/app.html` is gone (404). `/`, `/setup`, `/stats` redirects, `setup.html`, `stats.html`: unchanged. No backend route, WebSocket message or presenter changed. |
| Static assets | `styles.css`, `shell.css`, `vendor/lucide-local.js`, `vendor/anime.esm.min.js` moved (git renames, content unchanged) to `src/frontend/public/`, the Vite `publicDir`. Same URLs. Pages and the worktrees slot keep their relative references. |
| Build | `scripts/copyAssets.mjs` deleted; `build` = `tsc && tsc-alias && vite build`; `vite build` empties and rebuilds `dist/dashboard/` (the custom `clean-frontend-assets` plugin is gone). The committed `anime.esm.min.js` is byte-identical to the `animejs` package bundle the script used to copy (`cmp`); the now unused `animejs` dependency is removed (product-owner decision). |
| Serving | `dashboardStaticRoots`: from the build `[dist/dashboard]`; from the sources `[src/frontend/public, dist/dashboard]`. |
| Legacy deleted | `src/dashboard/` (index page + 67 modules: 68 files, 18,404 lines), `src/tests/units/dashboard/` (71 files, 9,980 lines), 5 legacy-only acceptance tests, `src/tests/helpers/inlineScript.ts`, factories `teamIntelligence` / `tribunalHearing` and the `src/tests/factories/` folder, the duplicate `src/tests/helpers/entityBuilder.ts` + its test. Whole PR: 184 files, +190 / −30,687 lines (renames counted once). |
| Mixed acceptance tests | 177, 179, 186, 223, 230, 234, 237, 238, 240, 241, `live3dTribunalCourtroom`: backend scenarios kept, legacy view assertions removed (the frontend acceptance tests of lots 245–259 cover the views). Where a scenario only asserted through the legacy view, a backend assertion on the same payload replaces it (230 author tracking, 238 concentration threshold, 240 cycle-time payload / pairing). |
| Folds | see below |
| Docs | `CLAUDE.md` (dashboard line, no factories), `.claude/rules/{coding-standards,frontend-coding-standards,frontend-testing-strategy,test-data-builders}.md`, skills `frontend-architecture`, `dashboard-styling` (tokens and file structure now in `src/frontend/public/`), `event-storming`, `clean-architecture/examples.md` (factory sample → builder), `src/frontend/CLAUDE.md` (pages, assets, dev loop), `docs/architecture/current.md` (§ 9 Dashboard + tree), `docs/ddd/event-storming/tracking.md`, feature tracker rows 244–259, master plan status. |

## Tooling

- Root `tsconfig.json`: `allowJs` removed (only the vendored scripts are JS, and `src/frontend` is excluded from the root program).
- `vitest.config.ts`: coverage no longer excludes `src/dashboard/**`.
- `.oxlintrc.json`: `ignorePatterns` → `src/frontend/public/vendor/**`; `@/dashboard/**` removed from the three frontend import bans (the folder no longer exists).
- `.oxfmtrc.json`: ignore → `src/frontend/public/vendor`; the `src/frontend/**` override (`embeddedLanguageFormatting: off`) still applies; `**/*.html` / `**/*.css` stay ignored.
- `frontendArchitecture.test.ts` already scanned the whole `src/frontend` (`.ts` and `.html`); no `src/dashboard` allowance existed. The public `.js` / `.css` files are not scanned (vendored).
- `package.json` `files`: `dist/` ships `dist/dashboard/` (pages, bundles, CSS, vendor); `scripts/` no longer has `copyAssets.mjs` (nothing ran it at install time).

## Verification

- `yarn verify`: typecheck (3 programs) + lint (0 errors, warnings only, size limits as before) + format + **779 test files / 6130 tests passed** after merging the lot-249 review fixes (base before this lot: 847 / 6862; the difference is the deleted legacy tests).
- `yarn build`: green — `dist/dashboard/index.html` 14.5 kB, `assets/index-<hash>.js` 452 kB (124 kB gzip), `setup` 24 kB, `stats` 32 kB, plus `styles.css`, `shell.css`, `vendor/`.
- `git status --short --ignored src`: clean (no ignored file under `src`).
- Acceptance test `src/tests/acceptance/254-frontend-cutover.acceptance.test.ts` (10 cases, real `createServer`): redirects `/` → `/dashboard/`, `/setup` → `/dashboard/setup.html`, `/stats?path=%2Fa%20b` → `/dashboard/stats.html?path=%2Fa%20b` (302); `/dashboard/styles.css`, `shell.css`, `vendor/lucide-local.js`, `vendor/anime.esm.min.js` → 200 with the right content type; served folders; legacy gone. Honest note: written after the implementation; it passed at its first run.

### Smoke check (no browser)

Starting `node dist/main/cli.js start` was **not done**: the PID file path is `homedir()/.config/reviewflow/reviewflow.pid` (`src/shared/services/daemonPaths.ts`, not `XDG_CONFIG_HOME`) and the server's shutdown handler removes it; it also starts the worktree / role-session sweep and the supervisor scheduler on the real home. Isolating `HOME` / `XDG_CONFIG_HOME` was refused by the session's guard, so the full start was skipped. Instead, the built static serving was checked read-only with Fastify `inject`, `@fastify/static` and `dist/main/dashboardStaticRoots.js` (production layout), and the redirects through the acceptance test above:

```
roots: ["…/dist/dashboard"]
200 text/html                 14469B /dashboard/
200 text/html                 14469B /dashboard/index.html
200 text/html                  3087B /dashboard/setup.html
200 text/html                  2201B /dashboard/stats.html
200 text/css                 134932B /dashboard/styles.css
200 text/css                 127881B /dashboard/shell.css
200 application/javascript   115925B /dashboard/vendor/anime.esm.min.js
200 application/javascript    10162B /dashboard/vendor/lucide-local.js
200 application/javascript   451625B /dashboard/assets/index-<hash>.js
200 application/javascript    97669B /dashboard/assets/webStorage-<hash>.js
200 application/javascript     3936B /dashboard/assets/canvasSceneRecorder-<hash>.js
200 application/javascript      728B /dashboard/assets/elementSeam-<hash>.js
200 application/javascript    23707B /dashboard/assets/setup-<hash>.js
200 application/javascript    32247B /dashboard/assets/stats-<hash>.js
404 application/json             90B /dashboard/app.html
/dashboard/ module script: <script type="module" crossorigin src="/dashboard/assets/index-<hash>.js">
```

Every `/dashboard/assets/*` referenced by the three pages answers 200.

## Duplicates folded or deferred

| Duplicate | Status |
|-----------|--------|
| `iconView` in `reviewQueue/…/queueIcon.view.ts` and `pullRequestDetail/…/pullRequestDetail.view.ts` (identical) | **folded** → `src/frontend/shared/views/icon.view.ts` |
| Review SLA bounds (`MIN/MAX/DEFAULT_REVIEW_SLA_HOURS`, `…_WARNING_PERCENT`) in `settings/entities/slaPolicy.ts` and `shared/reviewSla/reviewSla.ts` (same values) | **folded**: the settings module imports them from `shared/reviewSla` |
| `/api/repositories` parser (lot 252) | already folded by lot 259 |
| `src/tests/helpers/entityBuilder.ts` (lot 256) | **deleted** (only its own test used it) |
| Dead legacy modules (`queueLanes`, `cardCounters`, `assignee`, `cleanup`, `teamTab`, `developerSheet`, `insightsReport`, `sharedViewHelpers`, `keyInsights`, `collapsibleList`, SPEC-173 worktree panel, `#dev-sheet` keys) | **deleted** with `src/dashboard` |
| `TEXT_SIZES` / `parseTextSize` and the `review-flow-language` / `review-flow-text-size` keys in `shellChrome` and `stats` | **deferred**: same behavior, but folding moves a shell entity to `shared/` and touches 16 files of two pages |
| `FALLBACK_STROKE_COLOR = '#F4A93D'` in the setup avatar and the Ember flame presenters | **deferred**: two unrelated visuals that happen to share a colour |
| `avatarStateOf`, `projectNameOf` (two each) | not duplicates (different inputs and rules) |
| Settings form validations and defaults mirroring the server (lot 252) | kept by design (client-side validation, as legacy) |
| `#dev-sheet` markup in `index.html` (inert since SPEC-240, lot 250) | **deferred**: removing markup is a visible-DOM change; harmless |

## Deviations / decisions taken without the product owner

- Full `cli start` smoke check skipped (see above).
- `animejs` removed from `dependencies` (product-owner decision): nothing in `src`, `scripts`, the Vite or Vitest config imports or copies it; the served file is the committed vendored copy.
- Historical plans / specs / reports that mention `src/dashboard` are left as records (≈ 400 lines in `docs/plans/1xx–24x`).
- SPEC-241 vendor-neutral check restored on the new frontend (product-owner decision): `src/tests/units/frontend/translations/vendorNeutralLabels.test.ts` walks every `src/frontend/**/*.translations.ts` (both languages, `import.meta.glob`) and fails on `claude` / `anthropic`. The legacy checks covered the shell, monitoring and tribunal dictionaries and the settings markup, with no allowance. Walking every dictionary found one label: the setup wizard step `Claude login` (`setupWizard.step.claude-login`). It is **allowed, not renamed**: the server step `claude-login` really logs the Claude CLI in (and words itself `Authentification Claude`), and SPEC-241 scopes the rule to the dashboard views; renaming it would be a visible text change on the setup page. Proven RED without the allowance and with a planted label (removed). Model names `Opus` / `Sonnet` in the global model select are not checked (neither were they by the legacy test).
- `docs/specs/257-reviewflow-harness-mods.md` set to `## Status: implemented` to match the tracker (product-owner decision).

## Manual test checklist (product owner, Linux, real pull requests)

Open `http://localhost:<port>/dashboard/` after a hard reload. Keep the browser console open: any red error is a bug.

1. **Shell**: header, project tabs (SLA counts, breach colour), overview tab; switch projects; FR/EN toggle (every view re-renders in the new language); `a`/`A` text size; health pill popover (AI engine, platform CLI, worktrees line, version); capacity badge and popover; footer (connection websocket/polling, version, session metrics); toasts; desktop notification permission prompt.
2. **Review queue**: the seven lanes and their counts; search (focus kept while typing), author filter, sort, density toggle (persisted); SLA breach toggle; pagination; bulk selection bar; concentration banner → park author; row actions: follow-up, nudge (two-step, 6 s), park (undo toast), unpark, sync (spinner), force launch on a size-blocked PR, pending review confirm / dismiss, cancel review modal, mark as merged modal, polite dormant close dialog (default comment, empty comment refused); keyboard `j` `k` `x` `Enter` `/` `Escape`; live review banners (steps, elapsed time, cancel); completed reviews list, review file accordion and delete.
3. **PR drawer**: click a row title / `Enter` → drawer on the PR tab; step buttons; Explain (row spinner, brief, copy, dig deeper into Ember, refresh); panel actions (follow-up, park, unpark, mark merged, open tribunal, history, auto-follow-up toggle); `Escape` / overlay closes.
4. **Ember**: Ember tab (context card, suggestions), ask a question (streamed answer, typing dots, flame avatar), retry after an error.
5. **Merge request sheet**: from the tribunal `Open PR detail` or the history action: grade timeline and issues charts, token usage table, follow-up, approve, open link, close.
6. **Team**: flow / support tabs, bottleneck, counters per author (waiting, dormant, SLA breaches) → each jump focuses the queue (member, member SLA, SLA breach, dormant lane, scope search); pairing toggle; budget quick-apply; preventive action modal → apply to repository; copy snippet; export action plan; `Open stats`.
7. **Worktrees**: table, counters, degraded list; sweep (busy / conflict / error flash); forced cleanup; purge (arm, confirm, toasts, completed reviews refresh at once); nav badge; anime.js reveal animation (and none with reduced motion).
8. **Monitoring**: server / process / host / session cards refresh every 5 s only while shown; refresh button; offline notice when the server stops.
9. **Tribunal**: open from a PR (`3D Hearing`); 3D courtroom (drag orbit, wheel zoom, click an avatar), playback (play / pause / step / phase jumps), transcript / dossier tabs, 2D schematic, PR selector, live dot in the nav, single-mode banner → `Open project settings`.
10. **Settings**: open on a project (and the notice on the overview); tabs; SLA presets, sliders, dormant threshold and the immediate impact line; provider / model; advanced settings; validation messages; save → queue SLA / dormant lanes and capacity badge update; global model / trigger mode / timeout; interface language select.
11. **Projects**: manage panel toggle; add a project (invalid path messages, busy state), enable / disable, remove (open project → overview).
12. **Economics**: open the sheet; token usage tile; budget tile, slider, Apply (one POST per click), header budget label; `budget-exceeded` toast.
13. **Overview**: project cards (sparkline, MR links, docs link), click a card opens the project.
14. **Stats page** (`/stats?path=…` or `Open stats`): KPIs, charts, filter chips, project selector, recalculate, language and text size carried over.
15. **Setup page** (`/setup`, only on a machine where running a setup is fine): steps, prompts, avatar, done redirect.
16. **Logs**: logs sheet (open, realtime lines, clear, close); **version check**: check for updates, update / restart flow, copy command.

## Legacy bugs kept by the lots (record only)

Product-owner decision: no issue is filed; they are handled as they come.

- 244 — WebSocket URL hard-coded `ws://`: breaks behind HTTPS.
- 244 — a connect call while a socket is still connecting opens a second socket.
- 244 — a missing translation returns the key, no English fallback.
- 245 — setup progress polling never stops once started.
- 245 — a `null` polled setup state resets the rows to 10 pending steps.
- 245 — the setup page ignores the dashboard language and mixes French texts with English step labels.
- 246 — blocking trend arrow inverted (an improvement shows a red rising arrow).
- 246 — area fill under the grade trend / reviews-per-month curves is a wedge (extra `moveTo`).
- 246 — review activity buckets mix local year with ISO week (year-boundary weeks wrong) and local / UTC time.
- 246 — `stats.noKeyInsights` and `stats.noReviews` are French in the English dictionary.
- 246 — without server and stored language the stats page stays English with `<html lang="fr">`.
- 246 — ratio screen-reader text and `~3.1/MR` not translated.
- 246 — a failed stats recalculation gives no visible feedback.
- 247 — quick project switch: a late `/api/project-config` answer overwrites the newer project's config.
- 247 — a refused project config keeps polling the previous project.
- 247 — footer engine caption not re-translated on language change.
- 247 — logs sheet error count computed at opening only.
- 247 — every status poll resets the version button label / state, even while checking or restarting.
- 247 — toggling the health popover does not close the capacity popover.
- 247 — the AI engine notice is never hidden when the engine becomes unavailable without remediation.
- 247 — a language change re-checks the platform CLI.
- 247 — quiet-refresh targets ids absent from the page (only `#completed-reviews-section` gets `is-refreshing`).
- 247 — copy update command: unhandled clipboard failure, no toast.
- 248 — a refused follow-up / sync without `error` alerts `…: undefined`.
- 248 — the 30 s review files refresh closes an open review accordion.
- 248 — reopening a confirmation modal within 200 ms lets the pending hide timer hide it.
- 249 — Ember: an unreachable server leaves the bubble generating and the field disabled for good.
- 249 — Ember: a non-2xx answer keeps the typing dots and ends `is-answered`.
- 249 — Ember: a later answer overwrites the error message while the bubble ends `is-error`.
- 249 — Ember bubble author labels not re-translated on language change.
- 249 — refused automatic follow-up / approval without `error` alerts `…: undefined`.
- 249 — the approval question uses the project platform (MR / PR), not the merge request's.
- 249 — the merge request sheet keeps English-only strings (Review / Follow-up, Source, Target, chart labels…).
- 250 — the snippet copy toast reuses "Brief copied to the clipboard".
- 250 — the action plan writes the raw bus factor while the card shows bus factor + 1 with a pairing.
- 250 — the action plan `- Project:` line is hard-coded English.
- 250 — a team answer arriving after switching to the overview is still applied (no stale guard).
- 250 — team intelligence polled every 30 s even when another view is shown.
- 250 — `#dev-sheet` and the developer sheet / insights translations are dead since SPEC-240.
- 251 — server `worktreePanel.presenter.ts` words degraded reasons and recommended action in French only.
- 251 — last sweep date formatted with the browser locale, not the dashboard language.
- 252 — `t('toast.error')` has no text: an unreachable config read toasts the raw key.
- 252 — the token usage tile keeps the previous project's figures on the overview.
- 252 — a realtime `budget-status` updates the tile but not the header budget label.
- 252 — the open settings dialog is not re-rendered when its language select switches the language.
- 252 — an `<a>` inside the overview card `<button>` is invalid HTML.
- 252 — validation / server fallback messages French whatever the language; token usage, budget and manage panel English whatever the language.
- 253 — the tribunal camera (orbit, zoom) resets on every render (every 4 s poll, tick, click).
- 253 — one transient network failure stops the tribunal polling until the view is re-entered.
- 253 — `Reset camera` does not re-render: `Auto-orbit` keeps `aria-pressed="true"`.
- 253 — without a layout box the canvas backing store doubles every frame at DPR 2.
- 253 — persona title, tagline and the `Tribunal` prefix stay French in English (`titleEn`, `voiceTaglineEn` unused).
- 259 — `jump-dormant-lane` sets the lane without disarming an armed nudge.

## For the product owner: testing on Linux from a source checkout

```bash
cd <your review-flow checkout>
git fetch origin
git checkout refactor/254-frontend-cutover     # or master once merged
yarn install --frozen-lockfile                 # no dependency change in this PR, but the base branches may have some
yarn build                                     # tsc + vite build → dist/dashboard is rebuilt from scratch
reviewflow stop                                # or: node dist/main/cli.js stop
reviewflow start --daemon                      # or: node dist/main/cli.js start --daemon
```

Then open `http://localhost:<port>/dashboard/` with a hard reload (Ctrl+Shift+R) so the browser drops the old `index.html`. The in-app self-update only works on `master`, so use the manual steps above while testing the branch. To go back: `git checkout master && yarn build` and restart.
