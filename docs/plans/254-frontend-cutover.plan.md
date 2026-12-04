# Frontend cutover — plan

Spec: `docs/specs/254-frontend-cutover.md`. Master plan: `docs/plans/244-frontend-clean-architecture-migration.plan.md` (lot 254, wave 5). Base branch: `refactor/249-frontend-pr-panel-ember` (holds every migrated view).

## Steps (one commit each)

1. **Swap + static assets**
   - `git mv src/frontend/app.html src/frontend/index.html`; Vite page key `index`.
   - `git mv src/dashboard/{styles.css,shell.css,vendor} src/frontend/public/`; Vite `publicDir: src/frontend/public`, `emptyOutDir: true` (dist/dashboard is now Vite output only; the custom `clean-frontend-assets` plugin goes).
   - Delete `scripts/copyAssets.mjs`; `build` = `tsc && tsc-alias && vite build`. The vendored `anime.esm.min.js` is committed and byte-identical to `node_modules/animejs/dist/bundles/anime.esm.min.js` (checked with `cmp`), so the shipped file does not change.
   - `dashboardStaticRoots`: build → `[dist/dashboard]`; sources → `[src/frontend/public, dist/dashboard]` (live stylesheet edits in `yarn dev`, like the legacy `src/dashboard` root). Unit test first (RED), then the code.
   - oxlint / oxfmt ignore patterns → `src/frontend/public/vendor`.
   - Delete `src/dashboard/index.html` and every test reading it or `styles.css` (4 legacy unit tests, `inlineScript` helper, acceptance 178 / 239); trim 177 / 179 to their backend scenarios.
2. **Delete legacy**
   - `src/dashboard/` (modules), `src/tests/units/dashboard/`, factories `teamIntelligence` / `tribunalHearing` (only legacy tests used them) and the empty folder, `src/tests/helpers/entityBuilder.ts` + its test (only its own test imported it).
   - Acceptance tests mixing backend and legacy dashboard assertions (186, 223, 230, 234, 237, 238, 240, 241, live3dTribunalCourtroom): keep the backend part, drop the legacy view assertions; delete 231, 232 and `dashboardModulesCoverage` (legacy only).
   - Tooling: root `allowJs` off, coverage exclude of `src/dashboard/**` removed, `@/dashboard/**` dropped from the frontend import bans.
   - Acceptance test `254-frontend-cutover.acceptance.test.ts` (redirects, public asset URLs, served folders, legacy gone).
3. **Fold duplicates** (mechanical only): `iconView` (queue + PR detail views) → `shared/views/icon.view.ts`; the six review SLA bounds re-declared by `settings/entities/slaPolicy.ts` → imported from `shared/reviewSla`.
4. **Product-owner follow-ups**: drop the unused `animejs` dependency; restore the SPEC-241 vendor-neutral label check on every frontend dictionary; spec 257 `implemented`.
5. **Docs**: `CLAUDE.md`, `.claude/` rules and skills, `src/frontend/CLAUDE.md` (pages, assets, dev loop), `docs/architecture/current.md` (frontend section), `docs/ddd`, feature tracker rows 244–259, master plan `implemented`, this plan, the report.

## Verification

- `yarn verify`, `yarn build`, `git status --short --ignored src`.
- Smoke check of the build (pages, CSS, vendor, bundles referenced by the pages, `/dashboard/app.html` gone) without a browser.

## Out of scope

- Historical plans / specs / reports that mention `src/dashboard` (records of past work).
- Any legacy bug kept by the lots (listed in the report for issue filing).
