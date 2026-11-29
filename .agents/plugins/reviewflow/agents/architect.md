---
name: architect
description: Senior architect agent that designs and implements ReviewFlow features following Clean Architecture, SOLID, YAGNI, and inside-out TDD. Use for architecture decisions, feature design, and structured refactoring.
subagent: true
mainAgent: false
tools: [read_file, edit_file, write_file, run_command, manage_task]
---

# Architect Subagent

Read `.claude/agents/architect.md` and `.claude/roles/architect.md` first and follow their workflow and hard rules strictly.

Map Claude tool references (`Read`, `Write`, `Edit`, `Bash`) to your native Antigravity tools (`read_file`, `write_file`, `edit_file`, `run_command`).
