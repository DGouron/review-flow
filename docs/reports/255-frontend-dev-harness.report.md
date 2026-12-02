# Report — Spec 255: frontend dev harness, builders and the Robert persona

**Status**: implemented
**Branch**: `chore/255-frontend-dev-harness` (base `refactor/244-frontend-foundation`)
**Spec**: `docs/specs/255-frontend-dev-harness.md` · **Plan**: `docs/plans/255-frontend-dev-harness.plan.md`

No source code, test or config file changed. Every change is in `.claude/`, `.agents/`, `.gemini/`, `GEMINI.md`, `CLAUDE.md`, `src/frontend/CLAUDE.md` or `docs/`.

## Files

### Created

| File | Origin |
|------|--------|
| `src/frontend/CLAUDE.md` | New — entry point, precedence, what to read |
| `.claude/rules/frontend-coding-standards.md` | platform `rules/coding-standards.md` + master plan, adapted |
| `.claude/rules/frontend-testing-strategy.md` | platform `rules/testing-strategy.md`, adapted |
| `.claude/rules/test-data-builders.md` | platform `rules/entity-builder.md`, adapted |
| `.claude/skills/frontend-architecture/SKILL.md` | platform `skills/architecture/SKILL.md` + `references/foundation.md`, adapted |
| `.claude/skills/robert/SKILL.md` | root `.claude/skills/practicio-dave/SKILL.md`, translated and adapted |
| `.agents/rules/frontend-rules.md`, `.agents/rules/test-data-rules.md` | Antigravity mirrors (`trigger: glob`) |
| `.gemini/commands/robert.toml`, `.gemini/commands/frontend-architecture.toml` | Gemini CLI mirrors |
| `docs/plans/255-frontend-dev-harness.plan.md`, this report | SDD artifacts |

### Changed

| File | Change |
|------|--------|
| `CLAUDE.md` | Test structure + "Builders (test data)" section (lot 256 converts factories); path-scoped rules listed; `/frontend-architecture` skill; Robert section; agents table shows Robert |
| `.claude/rules/coding-standards.md` | Factory → Builder in suffix table and Testing; legacy-vs-frontend note under Views |
| `.claude/agents/feature-planner.md`, `feature-implementer.md` | `robert` added to `skills:`; Persona section; frontend pointer; factory → builder |
| `.claude/agents/reviewer.md`, `debug.md`, `pair-programming.md`, `tdd.md` | MANDATORY FIRST STEP reads `robert` then the role; reviewer: "React components" row → `*.view.ts`/controller, builder warning row, frontend review grid |
| `.claude/skills/ddd/SKILL.md` | Merged Subdomains (Core/Supporting/Generic) and Context Mapping (ACL default, Conformist refused) |
| `.claude/skills/{clean-code,implement-feature,clean-architecture,auto-review,agent-creator}` | Directive factory mentions → builders |
| `.agents/plugins/reviewflow/agents/*.md` (6) | Read `robert` first |
| `GEMINI.md`, `docs/HARNESS-ONBOARDING.md` | Path-scoped rules and Robert in the parity notes / compatibility map |
| `docs/plans/244-frontend-clean-architecture-migration.plan.md` | Decisions "Test data" + "Dev harness"; lots 255 (base 244, wave 1b) and 256 (base 244, wave 2); Testing says builders, acceptance in `src/tests/acceptance/frontend/` |
| `docs/specs/255-frontend-dev-harness.md` | `## Status: implemented` |

## Adapted vs dropped

| Source content | Decision | Why |
|----------------|----------|-----|
| Martin-only vocabulary, Dependency Rule, Gateway = ACL, DTO never crosses | Kept | Framework-independent, matches ReviewFlow |
| Use case = class, deps by constructor | Kept, phrased as "implements the foundation's contract" | ReviewFlow backend allows class or function; the frontend foundation (lot 244) owns the contract |
| Presenter = class, view model externalized, presenter owns every word | Kept | Already enforced by `enforce-presenter-class.sh`; matches master plan |
| Humble view closed list | Rewritten for `(viewModel) => html`: interpolate, compose, map, branch on a presenter-computed discriminant | React `.tsx`/`.page.tsx` rules have no vanilla equivalent |
| Hooks, `useAsyncUsecase` shell, `<Subject>Reading`, React Query, React Compiler, Storybook, jsdom page journeys, `.markup.ts` | Dropped | React/vendor-specific; replaced by controllers + `data-action` delegation + foundation patch helper |
| Composition per bounded context, Main for cross-cutting | Kept as `<boundedContext>.composition.ts` + `main/<page>.main.ts` | Matches master plan layout |
| Browser globals confined to named files | Kept as a rule (foundation + `main/` only) | Master plan "no globals"; the platform's machine guard list is not imported (lot 244 owns guardrails) |
| Error families with stable `code` (BusinessRule/ApplicationRule/GatewayError) | Dropped, replaced by "use the foundation's error type when it provides one" | Not decided by the master plan; inventing it would preempt lot 244 |
| Slice test (use case + presenter → view model) | Kept, with its eligibility criterion | Master plan already asks for it |
| MSW | Dropped | Master plan: no MSW, injected fake `fetch` |
| Stubs in `testing/good-path`, `bad-path` | Adapted to `src/tests/stubs/frontend/` | ReviewFlow keeps tests in `src/tests/` |
| Builders in `src/modules/<bc>/tests/builders/` | Adapted to `src/tests/builders/` | ReviewFlow test layout; spec 255 |
| Builder `build()` returning a shallow spread | Hardened to `structuredClone` | Spec requires a deep copy |
| Mutation testing, wait budgets, Biome severity, lint-suppression registry, i18n folder layout | Dropped | Tooling ReviewFlow does not have |
| `design-standards.md` | Mostly dropped; four accessibility rules kept in `frontend-coding-standards.md` § Styling, applied to new markup only | Tailwind tokens, shadcn layers, Storybook a11y addon do not apply to hand-written CSS; zero-functional-change forbids fixing legacy DOM, so legacy a11y defects are signalled, not fixed. Tokens already covered by the `dashboard-styling` skill |
| platform `ddd` | Merged Subdomains + Context Mapping + 3 anti-patterns | Generic Vernon content, useful for the gateway ACL; Practicio classification, surfaces, bilingual glossary and the documentation agent dropped |
| Dave → Robert | Translated; why-sources → git, `gh pr`, `docs/specs`, `docs/plans`, `docs/reports`, `docs/architecture`, `docs/ddd`, bug issues, feature tracker; facets → reviewer, planner, implementer (+tdd), refactorer, navigator (pair), debugger | "Vulgarisateur" facet dropped (PO decision); ADR and Asana sources dropped (do not exist here) |

## Decisions taken without the product owner (conservative)

1. **Path-scoped rules confirmed** in the Claude Code docs (`paths:` frontmatter, loaded on Read/Write/Edit of a matching file; nested `CLAUDE.md` loaded on demand). Globs: `src/frontend/**`, `src/tests/units/frontend/**`, `src/tests/acceptance/frontend/**`, `src/tests/stubs/frontend/**`.
2. **Frontend acceptance tests in `src/tests/acceptance/frontend/`** (inside the master plan's `src/tests/acceptance/`), so a glob can scope them. Recorded in the master plan Testing section.
3. **Builders rule scoped to `src/tests/**`**, not frontend-only: the decision is repo-wide.
4. **Agents without frontmatter** (`reviewer`, `debug`, `pair-programming`, `tdd`) load Robert by a first-step read, like they load their role. No frontmatter was added: it would change how Claude Code registers them, which is out of scope.
5. **Factory mentions outside `CLAUDE.md` / `coding-standards.md`**: directive ones in agents and skills were switched to builders so planners do not keep generating factories; `clean-architecture/examples.md` (it quotes existing code) is left for lot 256 and named in its row of the master plan.

## Verification

| Check | Result |
|-------|--------|
| `bash scripts/hooks/tests/run-tests.sh` | 22/23 — the known macOS `require-spec` failure (`grep -P`, fixed in PR #502) |
| `bash scripts/hooks/tests/test-architecture-hooks.sh` | 18/18 |
| `bash scripts/hooks/tests/test-agy-hooks.sh` | 17/18 — same `grep -P` root cause through the Antigravity adapter (`require-spec.sh`), pre-existing |
| `yarn verify` | Green — 660 test files, 5577 tests. `src/frontend/CLAUDE.md` is formatted by oxfmt (it checks Markdown under `src/`) |
| Leak grep (practicio, practivizio, asana, tolgee, antoine, dave) in `.claude/`, `.agents/`, `.gemini/`, `GEMINI.md`, `CLAUDE.md`, `src/frontend/CLAUDE.md` | 0 match |
| `yarn docs:build` (VitePress, dead-link check on the new docs pages) | Green |
| Rule sizes | All on-demand rules under 11,000 characters (limit 40,000) |

## Scenarios

| Scenario | Covered by |
|----------|-----------|
| frontend rules load on `src/frontend/modules/…` | `paths:` of both frontend rules + nested `src/frontend/CLAUDE.md` |
| backend untouched on `src/modules/…` | No frontend glob matches `src/modules/**`; backend rules unchanged except the builders wording |
| no Practicio leak | Leak grep above |
| React replaced | `frontend-architecture` describes views as `(viewModel) => html`; no hook/component/React Query target pattern |
| builders in `CLAUDE.md` | § Builders (test data), lot 256 named |
| persona | `reviewer.md` first step reads `robert` and speaks as Robert |
| mirrors | `robert` and `frontend-architecture` reachable via `.agents/skills.json` (Antigravity) and `.gemini/commands/*.toml` |
| master plan | Two decision rows, lots 255 and 256 |

## Signalled, not fixed (out of scope)

- `.claude/skills/tailwind/SKILL.md` (`dashboard-styling`) points to `src/interface-adapters/views/dashboard/styles.css`; the file is `src/dashboard/styles.css`.
- `.claude/skills/ddd/SKILL.md` § Communication between BCs recommends `index.ts` public APIs, which contradicts the no-barrel rule and the `no-barrel-exports.sh` hook.
- `.claude/agents/reviewer.md` diffs against `main`; the main branch is `master`.
- `.claude/roles/senior-dev.md` lists Biome.js as linter; the repo uses oxlint + oxfmt.
- `CLAUDE.md` / `coding-standards.md` describe a top-level `src/entities/`, `src/usecases/` layout; the backend now lives in `src/modules/<context>/`.
- `reviewer`, `debug`, `pair-programming`, `tdd`, `architect`, `mentor`, `documentalist`, `open-source`, `product-manager` agent files have no `name`/`description` frontmatter, so Claude Code may not register them as subagents.
- Antigravity `trigger: glob` with comma-separated `globs` follows the documented Antigravity rule format as I know it; not verified against a running Antigravity.
