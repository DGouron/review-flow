# Plan — Spec 255: frontend dev harness, builders and the Robert persona

## Status: implemented

Spec: `docs/specs/255-frontend-dev-harness.md`. Master plan: `docs/plans/244-frontend-clean-architecture-migration.plan.md`.

Harness-only lot: no source code, no tests, no config, no hook script. Every file below is Markdown or a mirror config of an existing harness file.

## Verified preconditions

| Fact | Source |
|------|--------|
| Claude Code loads a `.claude/rules/*.md` with `paths:` frontmatter only when Read/Write/Edit touches a matching file; globs are relative to the project root | code.claude.com/docs/en/memory, "Path-specific rules" |
| A nested `CLAUDE.md` loads on demand when Claude reads or edits a file in its directory | same page, "How CLAUDE.md files load" |
| On-demand files are truncated above 40,000 characters (200K context) | same page, "Claude ignores the end of my subdirectory CLAUDE.md" |
| `feature-planner` and `feature-implementer` preload skills via `skills:` frontmatter; `reviewer`, `debug`, `pair-programming`, `tdd` have no frontmatter and load their role with a "MANDATORY FIRST STEP" read | `.claude/agents/*.md` |
| Antigravity reads every skill under `.claude/skills` (`.agents/skills.json`); Gemini CLI exposes skills as `.gemini/commands/*.toml` | `.agents/skills.json`, `.gemini/commands/` |
| `src/frontend/shared/foundation/` and `src/tests/builders/entityBuilder.ts` do not exist yet (lot 244 in progress) | `git ls-tree origin/refactor/244-frontend-foundation` |

## Steps

| # | File | Action |
|---|------|--------|
| 1 | `.claude/rules/test-data-builders.md` | Create from platform `entity-builder.md`, scoped to `src/tests/**` |
| 2 | `.claude/rules/frontend-coding-standards.md` | Create from platform `coding-standards.md` + master plan, scoped to frontend paths |
| 3 | `.claude/rules/frontend-testing-strategy.md` | Create from platform `testing-strategy.md`, scoped to frontend paths |
| 4 | `src/frontend/CLAUDE.md` | Create: entry point, precedence, what to load |
| 5 | `.claude/skills/frontend-architecture/SKILL.md` | Create from platform `architecture` skill + `references/foundation.md`, foundation described by role |
| 6 | `.claude/skills/robert/SKILL.md` | Create from `practicio-dave`, English, why-sources and facets mapped to this repo |
| 7 | `.claude/skills/ddd/SKILL.md` | Merge subdomain classification and context mapping (Vernon) |
| 8 | 6 agents | Load Robert: `skills:` frontmatter for planner/implementer, first-step read for the others; factory mentions → builders |
| 9 | `CLAUDE.md`, `.claude/rules/coding-standards.md` | Builders instead of factories (lot 256 converts existing ones); list new rules, skills, persona |
| 10 | Other `.claude/skills` directive factory mentions | Builders (`clean-code`, `implement-feature`, `clean-architecture`, `auto-review`, `agent-creator`) |
| 11 | Mirrors | `.agents/rules/frontend-rules.md`, `.agents/rules/project-rules.md`, 6 `.agents/plugins/reviewflow/agents/*.md`, `.gemini/commands/{robert,frontend-architecture}.toml`, `GEMINI.md`, `docs/HARNESS-ONBOARDING.md` |
| 12 | Master plan | Decisions + lots 255/256 + Testing says builders |
| 13 | Verify | `bash scripts/hooks/tests/run-tests.sh`, `yarn verify`, leak grep (`practicio`, `Asana`, `Tolgee`, `Antoine`, `Dave`) |
| 14 | Close | Spec `implemented`, report `docs/reports/255-frontend-dev-harness.report.md`, commit, PR against `refactor/244-frontend-foundation` |

## Path scope of the frontend rules

`src/frontend/**`, `src/tests/units/frontend/**`, `src/tests/acceptance/frontend/**`, `src/tests/stubs/frontend/**`. The builders rule is scoped to `src/tests/**` (repo-wide, not frontend-only). Backend paths (`src/modules/**`, `src/shared/**`, …) match none of the frontend globs.

## Out of scope

Converting factories (lot 256), any foundation API (lot 244), `docs/feature-tracker.md`, `scripts/hooks/`.
