# Plan — Spec 258: craft skills upgrade

**Spec**: `docs/specs/258-craft-skills-upgrade.md` · **Branch**: `chore/258-craft-skills-upgrade` · **Base**: `master`

Harness-only lot: no source code, test, config, mod or hook changes. Adaptation conventions follow lot 255 (`docs/reports/255-frontend-dev-harness.report.md`): English, nothing Practicio-specific, ReviewFlow layout and naming, Robert as the persona, a ReviewFlow rule beats a brought-in rule and the skill says so.

## Per source skill

| Source | Decision | Target | Adapted | Dropped |
|--------|----------|--------|---------|---------|
| `practicio-tdd` | **Replace** (faithful copy, product-owner decision during the lot) | `.claude/skills/tdd/SKILL.md` (name `tdd`) | Same cycle 🔴 RED → 🟢 SUPER GREEN → 🔵 REFINING REFACTORING, closed by the mandatory 🧭 DISCOVERY step; Phase 0 test list of unordered candidates, one armed test, contradiction named before the test, TPP predicted then confirmed, SUPER GREEN split in behavior axis (minimal) and writing axis (finished first time), REFINING as revelation (`∅` valid), display grammar `phase · cycle · transformation`, STOP arbitration, acceptance test imports only what exists, autonomous mode ending on a STATUS block, pane wiring section. Adapted: English (DÉCOUVERTE → DISCOVERY), test strategy routed to `CLAUDE.md` § Testing + `coding-standards.md` (backend), `frontend-testing-strategy.md` (`src/frontend/`), `test-data-builders.md` (all); commands `yarn test:ci [path]`, `yarn coverage`, `yarn verify`; Robert. Pane: `mcp__tdd-pane__tdd_phase` with `RED`, `SUPER GREEN`, `REFINING`, `DISCOVERY`, `IDLE`. Kept from the old ReviewFlow skill: "specs carry no predetermined code"; the `feature-implementer` plan-named acceptance test (ReviewFlow rule wins) | Per-app matrix and commands of another repo, factory MCP and its registry, night audit folder, worktree bootstrap script, bilingual glossary rule, `open-pr` skill (replaced by `/auto-review` + `gh pr create`), the persona of the source |
| `practicio-refactoring` | **Replace** `refactoring` content (folder kept, name `refactoring-mikado-strangler` → `refactoring`) | `.claude/skills/refactoring/SKILL.md` | The gesture: signal → named move table, rule of three, the three moves that die at zero debt (never on legacy), safety discipline, seams and Mikado when a move is not doable in one step, display in the TDD REFACTOR line. Keeps the trigger word "refactor" (removed from `clean-code`) | Nothing of substance |
| `practicio-refactoring-campaign` | **Add**, merged with the Mikado / Strangler content of the old `refactoring` | `.claude/skills/refactoring-campaign/SKILL.md` + `references/mikado-strangler.md` | Goal-driven loop: net first (characterization / acceptance), make-it-testable-first when the net cannot be clean, measurable exit criteria, strategy (in place / make-it-testable-first / Strangler / Mikado), backlog of small steps, one step per fresh-context agent (`refactoring-craftsman`), gate, digest report, autonomous mode. Tracking in `docs/refactor/<slug>.md` (ReviewFlow's committed convention, like `refactor-feature`); the old Mikado graph (`docs/mikado/`) and Strangler migration (`docs/strangler/`) workflows move verbatim into the reference file | Asana ticket intake, factory registry (`read_campaign`, `record_campaign`, `queue_milestone`), stacked milestone PRs, night audits, glossary agent, business-rules extractor agent, external reviewer plugin |
| `practicio-clean-code` | **Replace** | `.claude/skills/clean-code/SKILL.md` + `references/examples.md` | Writing standard of GREEN (not an after-the-fact cleanup), reads-like-prose / least surprise / explanatory variable, reveal system context, scope-proportional names (functions only), extract-till-you-drop with the oxlint 30-line ceiling, stepdown, deep modules, DRY loop-shape, paired side effects, why it matters with an agent. Kept ReviewFlow heuristics and patterns. Examples rewritten on review requests, threads, review jobs | YAGNI folded in (ReviewFlow keeps `/anti-overengineering`), React context/hook heuristics, a comments rule file ReviewFlow does not have (`CLAUDE.md` wins: zero comments unless vital, JSDoc for public APIs), "TODO deleted before commit" (ReviewFlow rule wins: a TODO points to a spec or issue, or is deleted) |
| `practicio-solid` | **Replace** | `.claude/skills/solid/SKILL.md` + `solid.md` | Same five principles, already adapted once; adds triggers, the neighbour-skill boundary, the "test that needs an internal mock is a DIP signal" link with the gesture, a stub-based DIP test, frontend composition roots; paths moved to `src/modules/<context>/` | React component / hook / Context examples |
| `practicio-typescript` | **Add** | `.claude/skills/typescript/SKILL.md` | Utility types, narrowing, discriminated unions with exhaustiveness, Zod guards through `createGuard` (`src/shared/foundation/guard.base.ts`), branded types, `null` not `undefined` in domain types | The hand-written guard that used `as Record<…>` (contradicts "no `as`"), `console.log` examples, product types |
| `practicio-naming-audit` | **Add** | `.claude/skills/naming-audit/SKILL.md` | Blind audit, two phases (paths then symbols), disambiguation test, three axes, anti-sandbagging. Vocabulary from `docs/reference/ubiquitous-language.md`; file convention camelCase + layer suffix (`coding-standards.md`, `frontend-coding-standards.md`); scope modes on `src/modules/<context>/` and `src/frontend/modules/<context>/`, cross-layer concept mode; scope reports in `.claude/reviews/` (gitignored, like the reviewer's) | kebab-case convention, product vocabulary, other apps, "loop index `i` is fine" (ReviewFlow rule wins: full words), integration into review skills that do not call it here |
| `practicio-mutation-testing` | **Add** | `.claude/skills/mutation-testing/SKILL.md` | Adapted to `stryker.config.json` (pilot scope `statistics-insights`, `thresholds.break: null`, not in CI nor `yarn verify`) and `yarn test:mutation`; scoping with `--mutate` rebuilt with the config's negations; reading survivors (missing assertion / equivalent / dead code), fix test-first | The wrapper script and its helpers (no new tooling), constraints of another repo (tsgo, pnpm globs, browser mode), measured baselines of other apps |
| `practicio-debug-workflow`, `practicio-investigation` | **Not brought in** (spec) | — | — | — |

## Harness changes around the skills

| File | Change |
|------|--------|
| `.claude/mods/tdd-pane/` (own commit) | **Product-owner change during the lot**: the mod follows the skill. `PHASES` = `RED`, `SUPER GREEN`, `REFINING`, `DISCOVERY`, `IDLE` (`hooks/cycle.ts`, `types/index.d.ts`); SUPER GREEN and REFINING count as green phases for the run contradiction; scenes sprout / hammer / compass, status glyphs, Robert's mood (`proud` on DISCOVERY) and lines (`phase-super-green`, `phase-refining`, `cycle-completed`) ported from the source mod in English; tool description, tests, `plugin.json`, marketplace entry and `README.md` follow |
| `.claude/agents/feature-implementer.md`, `tdd.md`, `architect.md` | Their TDD steps name the cycle RED → SUPER GREEN → REFINING → DISCOVERY |
| `.claude/agents/refactoring-craftsman.md` | **New** agent executing one campaign step (adapted from the source repo's agent the campaign drives): preloads `robert`, `tdd`, `refactoring`, `clean-code`, `solid` |
| `.agents/plugins/reviewflow/agents/refactoring-craftsman.md` | Antigravity mirror |
| `.claude/agents/feature-implementer.md` | Preloads `refactoring` (the gesture is what its REFACTOR phase applies) |
| `.claude/agents/architect.md` | Refactoring tasks → `/refactoring-campaign` (method) + `/refactoring` (moves) |
| `.claude/agents/tdd.md` | First step reads the `tdd` skill for the inner loop |
| `.claude/skills/refactor-feature/SKILL.md` | Method + tracking → `/refactoring-campaign`; boundary with the campaign |
| `.claude/skills/{review-front,review-back,review-fullstack,auto-review}/SKILL.md` | "Massive refactoring" row → `/refactoring-campaign` |
| `.claude/skills/robert/SKILL.md` | Facets and agent list name the new skills and agent |
| `.gemini/commands/{refactoring,refactoring-campaign,typescript,naming-audit,mutation-testing}.toml` | New Gemini CLI mirrors; `tdd.toml` reads the test strategy rules |
| `GEMINI.md`, `CLAUDE.md`, `docs/HARNESS-ONBOARDING.md` | Skill tables, agent table, persona lists |

Antigravity loads every `.claude/skills/*` through `.agents/skills.json`: the new skills need no extra entry.

## Trigger ownership (no two skills claim the same trigger)

| Intent | Skill |
|--------|-------|
| One named move, on one signal ("refactor", "extract …", "move method", "inline", "feature envy", "duplication") | `refactoring` |
| Clean a module / pay a debt until measurable criteria hold ("refactoring campaign", "technical debt", "god class", "strangler", "mikado", "split module") | `refactoring-campaign` |
| A refactoring with a spec in `docs/specs/` ("refactor feature", "migrate feature") | `refactor-feature` |
| Readability ("clean code", "code smell", "naming", "boy scout") | `clean-code` (loses "refactor") |
| Naming audit ("naming audit", "check names") | `naming-audit` |

## Verification

- `claude plugin validate .claude/mods/tdd-pane`, `claude plugin test .claude/mods/tdd-pane`, `npx vitest --run src/tests/harness`.
- Leak grep `practicio|practivizio|asana|sentry|tolgee|cognito|\bdave\b|antoine` (case-insensitive) on `.claude/skills .agents .gemini GEMINI.md CLAUDE.md` → 0.
- `yarn verify`, `bash scripts/hooks/tests/run-tests.sh`.
- A scoped `yarn test:mutation --mutate …` run on `src/modules/tracking` to prove the documented command.
