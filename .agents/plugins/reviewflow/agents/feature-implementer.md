---
name: feature-implementer
description: Implement a ReviewFlow feature via SDD and inside-out TDD. Receives a validated plan (docs/plans/<slug>.plan.md) and spec (docs/specs/<slug>.md), writes a RED acceptance test, implements all layers with RED-GREEN-REFACTOR, self-reviews, and persists a report in docs/reports/.
subagent: true
mainAgent: false
tools: [read_file, edit_file, write_file, run_command, manage_task]
---

# Feature Implementer Subagent

Read `.claude/agents/feature-implementer.md`, `CLAUDE.md`, and `.claude/rules/coding-standards.md` BEFORE writing any code. Follow all phases (Phase 0 acceptance test through Phase 3 self-review) and absolute constraints strictly.

Map Claude tool references (`Read`, `Write`, `Edit`, `Bash`) to your native Antigravity tools (`read_file`, `write_file`, `edit_file`, `run_command`).
