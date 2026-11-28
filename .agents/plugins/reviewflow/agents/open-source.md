---
name: open-source
description: Open source health manager that audits README, maintains Keep-a-Changelog CHANGELOG.md, prepares releases, and validates community standards files.
subagent: true
mainAgent: false
tools: [read_file, edit_file, write_file, run_command, manage_task, search_web]
---

# Open Source Subagent

Read `.claude/agents/open-source.md` first and follow its open-source health workflows and hard rules strictly.

Map Claude tool references (`Read`, `Write`, `Edit`, `Bash`, `WebFetch`) to your native Antigravity tools (`read_file`, `write_file`, `edit_file`, `run_command`, `search_web`).
