# Harness Onboarding — ReviewFlow

Day-1 guide for a developer or agent joining ReviewFlow and using the **Claude + Gemini harness** (skills, hooks, SDD pipeline).

---

## TL;DR — 5 commands to know

```bash
yarn verify                            # typecheck + lint + test:ci — run before every commit
yarn test:ci                           # Vitest one-shot (CI mode)
systemctl --user restart reviewflow-app  # Restart the local service after config changes
yarn build                             # Compile TypeScript + resolve aliases
yarn docs:dev                          # VitePress dev server for documentation
```

---

## What the harness does for you

When you run **Claude Code** or **Antigravity** in ReviewFlow, **11 hooks** + skills + agents are active (single source of truth in `scripts/hooks/` and `.claude/`).

- **You cannot create an `index.ts`** (barrel exports forbidden) — `no-barrel-exports.sh`
- **You cannot violate Clean Architecture layers** — `enforce-dependency-rule.sh`, `enforce-gateway-port-purity.sh`, `enforce-presenter-class.sh`
- **You cannot commit on `master`** — create a `feat/<issue>-description` branch — `protect-main-branch.sh`
- **You cannot push to `master`** or force-push — `protect-main-push.sh`
- **You cannot commit if `yarn test:ci` fails** — fix first — `pre-commit-gate.sh`
- **You cannot invoke `feature-implementer` without a valid spec** — `require-spec.sh`
- **A stale spec status blocks commit** — `verify-spec-updated.sh`
- **Session start injects feature tracker status** into context — `session-context.sh`
- **Session start names the harness mods you have not installed** (Claude Code only, never blocks) — `mods-install-check.sh`

All hook scripts live in `scripts/hooks/` — Antigravity reuses them via `scripts/hooks/agy-hook-adapter.sh` (configured in `.agents/hooks.json`). Tests live in `scripts/hooks/tests/`.

**Harness mods (Claude Code only, optional).** `.claude/mods/` is the `reviewflow-mods` marketplace: panes and status lines that *show* the harness at work (the TDD cycle, Robert's explanations). Install and reload are in `.claude/mods/README.md`. A mod never holds a rule alone — see `.claude/rules/claude-mods.md`.

---

## Claude + Gemini Compatibility Map

`.claude/` and `CLAUDE.md` remain the single source of truth. Antigravity and Gemini CLI layer thin configs on top without duplicating rules, skills, or hook logic:

| Capability | Claude Code | Antigravity | Gemini CLI |
|------------|-------------|-------------|------------|
| Instructions | `CLAUDE.md` | `GEMINI.md` (inlines `CLAUDE.md`) | `GEMINI.md` + `CLAUDE.md` via `.gemini/settings.json` |
| Universal rules | `.claude/rules/*.md` | `.agents/rules/project-rules.md` (inlines `.claude/rules/`) | Referenced from `GEMINI.md` |
| Path-scoped rules (frontend, test data) | `.claude/rules/*.md` with `paths:` + `src/frontend/CLAUDE.md` | `.agents/rules/{frontend-rules,test-data-rules}.md` (`trigger: glob`) | Listed in `GEMINI.md`, read manually |
| Persona Robert | `.claude/skills/robert/` (loaded by 7 agents) | Same skill via `.agents/skills.json` + agent mirrors | `.gemini/commands/robert.toml` |
| Skills | `.claude/skills/*/SKILL.md` | `.agents/skills.json` → `.claude/skills` | `.gemini/commands/*.toml` + `/skill <name>` |
| Commands (`/status`, `/test`) | `.claude/commands/*.md` | `.agents/skills/{status,test}/SKILL.md` | `.gemini/commands/{status,test}.toml` |
| Subagents | `.claude/agents/*.md` | `.agents/plugins/reviewflow/agents/*.md` | Execute protocols directly |
| Hooks | `.claude/settings.json` | `.agents/hooks.json` → `agy-hook-adapter.sh` | Manual (see `GEMINI.md`) |
| MCP (`review-progress`) | `.mcp.json` | `.agents/plugins/reviewflow/mcp_config.json` | `.gemini/settings.json` |

---

## The SDD pipeline — how to ship a feature

5 steps:

1. **`/product-manager`** — challenge scope + INVEST + spec DSL → `docs/specs/<slug>.md`
2. **`/implement-feature docs/specs/XX.md`** — orchestrates planner + TDD implementer agents
3. The `feature-planner` agent → `docs/plans/<slug>.plan.md`
4. The `feature-implementer` agent → TDD (RED → SUPER GREEN → REFINING) + `docs/reports/<slug>.report.md`
5. **`/ship`** — hooks verify spec/tracker → conventional commit + push

Feature tracker: `docs/feature-tracker.md` — statuses: `drafted` → `planned` → `implementing` → `implemented`.

---

## Key skills

### Mandatory (use before writing any code)

| Skill | When |
|-------|------|
| `/tdd` | Always — no production code without a failing test first |
| `/architecture` | Creating new entity, use case, or gateway |
| `/anti-overengineering` | Before adding patterns, abstractions, or "improvements" |

### Craft (spec 258)

| Skill | When |
|-------|------|
| `/tdd` | The cycle: test list, one armed test, RED → SUPER GREEN → REFINING → DISCOVERY, TPP, STOP; shown live by the `tdd-pane` mod |
| `/refactoring` | One named move on an observable signal, green before and after |
| `/refactoring-campaign` | A refactoring goal without a spec, looped to measurable exit criteria (Mikado / Strangler Fig inside) |
| `/refactor-feature` | A refactoring specified in `docs/specs/` |
| `/clean-code`, `/solid`, `/typescript` | Writing standard, responsibility placement, type safety |
| `/naming-audit` | Blind audit of names |
| `/mutation-testing` | Do the tests catch a change? Stryker on a scoped module |

### Workflow

| Skill | When |
|-------|------|
| `/implement-feature` | Autonomous feature implementation |
| `/ship` | Commit + push (runs hooks) |
| `/skill-creator` | Create or modify a skill |

---

## Your 3 first actions (sanity check)

```bash
# 1. Verify quality gates pass
yarn verify

# 2. Run hook test suites (Claude + Architecture + Antigravity)
bash scripts/hooks/tests/run-tests.sh
bash scripts/hooks/tests/test-architecture-hooks.sh
bash scripts/hooks/tests/test-agy-hooks.sh

# 3. Confirm feature tracker is loaded
cat docs/feature-tracker.md | head -5
```

---

## Hooks reference

| Hook | Trigger | Purpose |
|------|---------|---------|
| `no-barrel-exports.sh` | Write\|Edit | Blocks `index.ts` barrel creation |
| `protect-main-branch.sh` | git commit | Blocks commit on `master` |
| `protect-main-push.sh` | git push | Blocks push to `master`, force-push |
| `pre-commit-gate.sh` | git commit | Runs `yarn test:ci` before commit |
| `verify-spec-updated.sh` | git commit | Checks spec status is not stale |
| `require-spec.sh` | Agent | Blocks `feature-implementer` without spec |
| `session-context.sh` | SessionStart | Injects tracker status into context |
| `mods-install-check.sh` | SessionStart | Names missing `reviewflow-mods` mods + install commands (Claude Code only) |

---

## Context: ReviewFlow vs shiplens differences

| Aspect | ReviewFlow | shiplens |
|--------|-----------|---------|
| Package manager | yarn | pnpm |
| Main branch | `master` | `main`/`master` |
| Framework | Fastify 5 + Node 20 | NestJS 11 |
| Test runner | Vitest (`yarn test:ci`) | Vitest (`pnpm test`) |
| Linter | Oxlint + oxfmt | Biome |
| Tracker path | `docs/feature-tracker.md` | `docs/feature-tracker.md` |
| Specs | `docs/specs/` | `docs/specs/<bc>/` |

---

## Runtime mental model

Reviews no longer spawn `claude -p` in your checkout. Each MR runs in a **dedicated pre-built git worktree** at `~/.reviewflow/worktrees/<platform>-<slug>-<mrNumber>`, dispatched with `claude --bg` (detached background session). Completion is detected via three first-wins signals: MCP `set_phase`, `claude agents --json` polling, 15-min timeout. Worktrees are reused on followup, removed on merge/close, and a daily sweep reclaims stale ones (>24h closed or >7d mtime).

Full state machine: [Worktree Lifecycle](./architecture/worktree-lifecycle.md). When in doubt about operator behaviour, that page documents the ground truth.

---

_Last updated: 2026-05-26_
