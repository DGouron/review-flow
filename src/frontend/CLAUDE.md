# ReviewFlow frontend — `src/frontend/`

The TypeScript dashboard. It replaced the vanilla JS `src/dashboard/` page by page (Strangler Fig, lots 244 to 254); the legacy folder is gone. Clean Architecture, TypeScript vanilla + Vite, no UI framework, the existing `styles.css` / `shell.css` kept.

This file adds to the root `CLAUDE.md`; it replaces none of it.

## Read before touching anything here

| What                                                                         | Where                                                                           |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Migration contract: decisions, target layout, lots, per-lot workflow, freeze | `docs/plans/244-frontend-clean-architecture-migration.plan.md`                  |
| Your lot's spec, plan and report                                             | `docs/specs/<n>-frontend-<slug>.md`, `docs/plans/…`, `docs/reports/…`           |
| Coding rules (path-scoped, auto-loaded here)                                 | `.claude/rules/frontend-coding-standards.md`                                    |
| Testing rules (path-scoped, auto-loaded here)                                | `.claude/rules/frontend-testing-strategy.md`                                    |
| Test data (auto-loaded in `src/tests/`)                                      | `.claude/rules/test-data-builders.md`                                           |
| Tactical guide                                                               | `frontend-architecture` skill (`.claude/skills/frontend-architecture/SKILL.md`) |
| Exact foundation API                                                         | `src/frontend/shared/foundation/` — read the code; never guess a signature      |
| CSS tokens                                                                   | `dashboard-styling` skill (`.claude/skills/tailwind/SKILL.md`)                  |

Gemini CLI does not load path-scoped rules automatically (Antigravity does, through `.agents/rules/frontend-rules.md`): read the three rule files above before writing code in this folder.

## Precedence

1. `CLAUDE.md` and `.claude/rules/coding-standards.md` (naming, imports, TypeScript, scope discipline).
2. The frontend rules, which refine them for the browser.
3. **Exception — test data**: builders (`test-data-builders.md`) replace factories everywhere.
4. The master plan's decisions. A lot that needs to break one stops and reports to the orchestrator instead of improvising.

## Non-negotiables in one screen

- **Zero functional change** during the migration: same endpoints, WebSocket messages, texts (en/fr), DOM ids and classes. A legacy bug goes in the report, not in the diff.
- Views are `(viewModel) => html`; presenters own every word and format; controllers bind `data-action` events and stay thin; `main/*.main.ts` and `*.composition.ts` are the only places that instantiate.
- No `window.X`, no inline `on*=` handler, no module-level mutable state in views or controllers.
- A module never imports another module or server code.
- `vite` is the only approved new dependency.
- Do not edit `docs/feature-tracker.md` from a migration lot (the orchestrator does).

## Commands

```bash
yarn verify      # typecheck (server + frontend) + lint + format:check + test:ci — before every commit
yarn test:ci     # Vitest one-shot
yarn build       # includes the Vite build of src/frontend
```

## Pages, assets and the dev loop

- Pages: `index.html` (the dashboard, `/dashboard/`), `setup.html`, `stats.html`; each loads one `main/<page>.main.ts` (`vite.config.ts` lists them).
- Static assets: `public/` (`styles.css`, `shell.css`, `vendor/lucide-local.js`, `vendor/anime.esm.min.js`) is the Vite `publicDir`, copied as is to `dist/dashboard/` and served at `/dashboard/<file>`. Pages reference them relatively with `vite-ignore`.
- `yarn build` runs `tsc` then `vite build`, which empties and rebuilds `dist/dashboard/`.
- `yarn dev`: `predev` builds the pages once, then the server runs from the sources and serves `src/frontend/public/` first (stylesheet edits are live on reload) and `dist/dashboard/` for the pages and bundles. Run `yarn dev:frontend` (`vite build --watch`) in a second terminal to rebuild the bundles when a `.ts` or `.html` file changes.
