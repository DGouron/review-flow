# ReviewFlow GEMINI.md

This file enables **Antigravity** and **Gemini CLI** to work on ReviewFlow in parallel with Claude Code, using `.claude/` and `CLAUDE.md` as the single source of truth.

## Shared Source of Truth

- **Project instructions**: `CLAUDE.md` (loaded inline below for Antigravity, and via `.gemini/settings.json` `contextFileName` for Gemini CLI)
- **Universal rules** (always apply — read these files before acting if not already inlined in your context):
  - `.claude/rules/anti-hallucination.md`
  - `.claude/rules/reformulation.md`
  - `.claude/rules/prompt-structure.md`
  - `.claude/rules/scope-discipline.md`
  - `.claude/rules/coding-standards.md`
  - `.claude/rules/claude-mods.md` (Claude Code mods in `.claude/mods/`: visibility only, never a rule's only enforcement)
- **Path-scoped rules** (Claude Code loads them by `paths:` frontmatter; Antigravity by `trigger: glob` in `.agents/rules/`; in Gemini CLI read them yourself before touching a matching file):
  - `src/tests/**` → `.claude/rules/test-data-builders.md` (builders, never new factories)
  - `src/frontend/**` and frontend tests → `src/frontend/CLAUDE.md`, `.claude/rules/frontend-coding-standards.md`, `.claude/rules/frontend-testing-strategy.md`
- **Persona**: `.claude/skills/robert/SKILL.md` — the senior-dev voice loaded by the reviewer, feature-planner, feature-implementer, refactoring-craftsman, debug, pair-programming and tdd agents (Gemini CLI: `/robert`)
- **Skills**: `.claude/skills/*/SKILL.md` (loaded automatically in Antigravity via `.agents/skills.json`, and exposed in Gemini CLI via `.gemini/commands/*.toml` — craft skills: `/tdd`, `/refactoring`, `/refactoring-campaign`, `/typescript`, `/naming-audit`, `/mutation-testing`; any other skill through `/skill <name>`)
- **Commands**: `.claude/commands/status.md` and `.claude/commands/test.md` (exposed as Antigravity skills in `.agents/skills/` and Gemini CLI commands in `.gemini/commands/`)
- **Roles**: `.claude/roles/*.md`
- **Agents**: `.claude/agents/*.md` (registered as Antigravity subagents in `.agents/plugins/reviewflow/agents/`)
- **Hooks**: `scripts/hooks/*.sh` (enforced in Antigravity via `.agents/hooks.json` + `scripts/hooks/agy-hook-adapter.sh`)

## Tool Name Mapping (Claude → Gemini)

Shared skills, agents, and rules occasionally mention Claude Code tool names. Map them as follows:

| Claude Code | Antigravity | Gemini CLI |
|-------------|-------------|------------|
| `Read` | `read_file` | `read_file` |
| `Write` | `write_file` | `write_file` |
| `Edit` | `edit_file` | `replace` |
| `Bash` | `run_command` | `run_shell_command` |
| `Glob` / `Grep` / `LS` | `run_command` (`rg`/`find`/`ls`) | `glob` / `search_file_content` / `list_directory` |
| `Agent` | `invoke_subagent` | N/A (execute protocol directly) |
| `WebSearch` / `WebFetch` | `search_web` | `google_web_search` / `web_fetch` |

## Harness Parity Notes

- **Antigravity**: Deterministic hooks in `.agents/hooks.json` enforce the same rules as `.claude/settings.json` (no barrel exports, Clean Architecture dependency rule, gateway port purity, presenter class naming, branch/push protection, pre-commit test gate, spec verification, and session context injection).
- **Gemini CLI**: Does not run Claude/Antigravity PreToolUse hooks automatically. Manually uphold the same guardrails before writing files or running git commands: never create `index.ts`, never commit/push on `master`, always run `yarn verify` before committing, and verify specs before feature implementation.
- **Note on agent docs**: Some shared agent files reference `.claude/CLAUDE.md` — the root instruction file is `CLAUDE.md` (and this `GEMINI.md`).

@[ReviewFlow CLAUDE.md](CLAUDE.md)
