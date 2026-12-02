# Report — Spec 258: craft skills upgrade

**Status**: implemented
**Branch**: `chore/258-craft-skills-upgrade` (base `master`)
**Spec**: `docs/specs/258-craft-skills-upgrade.md` · **Plan**: `docs/plans/258-craft-skills-upgrade.plan.md`

No source code, test, config or hook changed. Changes are in `.claude/skills/`, `.claude/agents/`, `.agents/`, `.gemini/`, `GEMINI.md`, `CLAUDE.md`, `docs/` — and in `.claude/mods/tdd-pane/` (with its README and marketplace entry), allowed by a product-owner change during the lot (below).

## Product-owner change during the lot

The first brief asked the TDD skill to announce only the phases the `tdd-pane` mod accepted (`RED`, `GREEN`, `REFACTOR`, `IDLE`). The product owner then decided:

1. the `tdd` skill is a faithful copy of the source skill: RED → SUPER GREEN → REFINING REFACTORING, mandatory DISCOVERY after each green, Phase 0 test list, one armed test, TPP, contradiction per test, STOP, autonomous mode, display grammar, pane wiring — only ReviewFlow-required adaptations;
2. the skill announces `RED`, `SUPER GREEN`, `REFINING`, `DISCOVERY`, `IDLE`;
3. the `tdd-pane` mod follows the skill.

The spec's Rules and Scenarios were updated accordingly. The mod change is its own commit (`feat(harness): spec-258 tdd-pane follows the SUPER GREEN / REFINING cycle`).

## Per source skill

| Source | Became | Adapted | Dropped |
|--------|--------|---------|---------|
| TDD | `.claude/skills/tdd/SKILL.md` (replaced, name `tdd`) | Full cycle and discipline kept; English (DÉCOUVERTE → DISCOVERY); per-layer matrix taken from `CLAUDE.md` § Testing + `coding-standards.md` (backend), `frontend-testing-strategy.md` (`src/frontend/`), `test-data-builders.md`; commands `yarn test:ci [path]`, `yarn coverage`, `yarn verify` (the old skill's `yarn test:run` does not exist); ReviewFlow examples (review requests, tracking, SLA); autonomous mode rebuilt on ReviewFlow gates (decisions in the report or PR, `/auto-review`, `yarn verify`, `gh pr create`, STATUS block); "specs carry no predetermined code" kept from the old skill; the `feature-implementer` plan-named acceptance test is stated as the ReviewFlow exception to "an acceptance imports only what exists" | Another repo's per-app matrix, its factory MCP and night audit folder, worktree bootstrap script, bilingual glossary rule, open-PR skill |
| Refactoring (gesture) | `.claude/skills/refactoring/SKILL.md` (replaced; name `refactoring-mikado-strangler` → `refactoring`) | Signal → move table, rule of three, three moves that die at zero debt (never on legacy), safety discipline with ReviewFlow commands and commit scope, seams / Mikado pointer | — |
| Refactoring campaign | `.claude/skills/refactoring-campaign/SKILL.md` + `references/mikado-strangler.md` (added) | Net first, make-it-testable-first, measurable gate, strategy, backlog, fresh-context loop, digest report, autonomous mode; tracking in `docs/refactor/<slug>.md` (ReviewFlow's committed convention); the old Mikado / Strangler interactive workflows moved verbatim into the reference (no knowledge lost); boundary with `refactor-feature` (spec-driven) | Ticket tracker intake, factory registry and stacked milestone PRs, glossary agent, business-rules extractor, external reviewer plugin |
| Clean code | `.claude/skills/clean-code/SKILL.md` + `references/examples.md` (replaced) | Writing standard of SUPER GREEN; prose / least surprise / explanatory variable; reveal system context; scope-proportional names (functions only — full-words rule wins for variables); extract-till-you-drop under the oxlint ceiling; stepdown; deep modules; DRY loop shape; paired side effects; examples on review requests, threads, workspaces; ReviewFlow heuristics kept; lost the "refactor" trigger to `refactoring` | YAGNI folded in (ReviewFlow keeps `/anti-overengineering`), React heuristics, a comments rule file ReviewFlow does not have (`CLAUDE.md` wins), "never commit a TODO" (ReviewFlow rule wins: a TODO points to a spec or issue) |
| SOLID | `.claude/skills/solid/SKILL.md` + `solid.md` (replaced) | Triggers, Robert instead of the architect role read, neighbour-skill boundary, DIP stub test, frontend composition roots, paths moved to `src/modules/<context>/` | React component / hook / Context examples |
| TypeScript | `.claude/skills/typescript/SKILL.md` (added) | `createGuard` foundation, narrowing without `as` (the source's guard used `as Record<…>`), exhaustive discriminated unions, branded types, `null` for absence | Product types, `console.log` examples |
| Naming audit | `.claude/skills/naming-audit/SKILL.md` (added) | Blind two-phase audit, disambiguation test (aligned with `frontend-coding-standards.md` "name by intent"), glossary `docs/reference/ubiquitous-language.md`, camelCase + layer suffix convention, backend / frontend / cross-layer modes, reports in `.claude/reviews/` (gitignored) | kebab-case convention, product vocabulary, other apps; "loop index `i` is fine" (ReviewFlow full-words rule wins) |
| Mutation testing | `.claude/skills/mutation-testing/SKILL.md` (added) | `stryker.config.json` pilot facts, `yarn test:mutation --mutate "<scope>,<negations>"` (a CLI `--mutate` replaces the configured list whole), `--testFiles`, `--incremental` under `reports/mutation/`, reading survivors, measured cost, not a gate | The wrapper script and its helpers (no new tooling), another repo's constraints and baselines |
| Debug workflow, investigation | Not brought in (spec) | — | — |

## Skills renamed or merged, and who references them

| Change | Referenced by (updated) |
|--------|-------------------------|
| `refactoring` now the gesture (was the Mikado / Strangler guide) | `refactor-feature`, `review-front`, `review-back`, `review-fullstack`, `auto-review` ("Massive refactoring" → `/refactoring-campaign`), `architect` agent, `robert`, `CLAUDE.md`, `.gemini/commands/refactoring.toml` |
| Mikado / Strangler merged into `refactoring-campaign/references/mikado-strangler.md` | `refactor-feature` (method + tracking), `refactoring` (pointer), `CLAUDE.md` § Refactoring |
| New agent `refactoring-craftsman` (driven by the campaign) | `CLAUDE.md` agents table, `GEMINI.md`, `robert`, Antigravity mirror `.agents/plugins/reviewflow/agents/refactoring-craftsman.md` |
| `feature-implementer` preloads `refactoring` | its REFINING phase applies the gesture |
| Cycle names RED → SUPER GREEN → REFINING → DISCOVERY | `feature-implementer`, `tdd`, `architect` agents; `implement-feature`, review skills, `CLAUDE.md`, `HARNESS-ONBOARDING.md`, Gemini `tdd.toml`, Antigravity mirrors |

Mirrors: Antigravity reads every `.claude/skills/*` through `.agents/skills.json` (no entry to add). Gemini CLI: new `refactoring.toml`, `refactoring-campaign.toml`, `typescript.toml`, `naming-audit.toml`, `mutation-testing.toml`; `tdd.toml` now reads the builders and frontend strategy rules.

## Trigger ownership

`refactoring` owns "refactor", "refactoring", "extract …", "move method", "inline", "duplication", "feature envy"; `refactoring-campaign` owns campaign vocabulary ("refactoring campaign", "technical debt", "god class", "strangler", "mikado", "split module", "replace library", "migration architecture"); `refactor-feature` keeps "refactor/migrate … feature"; `clean-code` no longer claims "refactor".

## Decisions taken without the product owner (conservative)

1. **New `refactoring-craftsman` agent** rather than reusing `feature-implementer`: the campaign needs a fresh context per step, `feature-implementer` is spec-bound (the `require-spec.sh` hook blocks it without a spec) and updates the feature tracker. Additive, no existing agent changed in behavior.
2. **Campaign tracking committed in `docs/refactor/<slug>.md`**, the convention `refactor-feature` already uses, instead of a local-only folder.
3. **Folder `refactoring` kept for the gesture** (renamed skill `refactoring-mikado-strangler` → `refactoring`), so `/refactoring` still resolves; the Mikado / Strangler text moved verbatim, not rewritten.
4. **Mutation testing without a wrapper script**: the spec forbids new tooling; the skill documents the exact `--mutate` rebuild instead.
5. **Naming-audit reports in `.claude/reviews/`** (gitignored, like the reviewer's), not a committed docs folder.

## Verification

| Check | Result |
|-------|--------|
| Leak grep `practicio\|practivizio\|asana\|sentry\|tolgee\|cognito\|\bdave\b\|antoine` (case-insensitive) on `.claude/skills .agents .gemini GEMINI.md CLAUDE.md` (+ `.claude/agents`, `.claude/mods`) | 0 match |
| `yarn verify` | Green — 760 test files, 6100 tests |
| `bash scripts/hooks/tests/run-tests.sh` | 29/29 |
| `test-architecture-hooks.sh`, `test-agy-hooks.sh` | 18/18, 18/18 |
| `claude plugin validate .claude/mods/tdd-pane` | Validation passed |
| `claude plugin test .claude/mods/tdd-pane` | 78 pass, 0 fail |
| `npx vitest --run src/tests/harness` | 44/44 (the CLI on `PATH` is the pinned 2.1.330, so the engine checks ran) |
| `yarn test:mutation --mutate "src/modules/tracking/entities/qualityGate/**/*.ts,!…schema.ts,!…gateway.ts,!src/**/*.d.ts"` | 51 mutants, 96.08 %, 2 survivors, 31 s — the command documented in `mutation-testing` works on `src/modules/tracking` |

## Scenarios

| Scenario | Covered by |
|----------|-----------|
| tdd phases | `tdd` § *TDD pane* (RED, SUPER GREEN, REFINING, DISCOVERY, IDLE); mod `PHASES` |
| pane accepts the cycle | `register.test.ts` "refuses a phase the tdd skill does not name" (`GREEN` refused, accepted list named), "closes the cycle on DISCOVERY"; `cycle.test.ts` |
| pane contradiction | `cycle.test.ts` red run under SUPER GREEN / REFINING; `register.test.ts` red run under SUPER GREEN, red `yarn verify` under REFINING |
| tdd without pane | `tdd` § *Plug in the pane* step 3, § *TDD pane* step 1 |
| tdd strategy (frontend use case) | `tdd` § *Test strategy*: `src/frontend/**` → `frontend-testing-strategy.md` |
| refactoring split | `refactoring` (one move), `refactoring-campaign` (goal to done), `references/mikado-strangler.md` (large migration) |
| mutation testing on `src/modules/tracking` | `mutation-testing` § *Scope every run*, measured run above |
| no leak | leak grep above |
| mirrors | `.agents/skills.json` → `.claude/skills`; `.gemini/commands/{typescript,naming-audit,mutation-testing,refactoring,refactoring-campaign}.toml` |

## Signalled, not fixed (out of scope)

- `.claude/agents/feature-implementer.md` and `feature-planner.md` still place entities in `src/entities/` and use cases in `src/usecases/`; the backend lives in `src/modules/<context>/` (already signalled by lot 255 for `CLAUDE.md` / `coding-standards.md`).
- `CLAUDE.md` § Development Commands says `yarn test` runs "with UI"; `package.json` maps it to `vitest` (watch mode) and `test:ui` to the UI.
- `stryker.config.json` names its HTML report `insights.html` whatever the scope; a scoped run overwrites the pilot's report.
