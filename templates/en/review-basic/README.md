# review-basic

A minimal code review skill template for Reviewflow: one analysis pass, findings ruled through `record_verdict`.

## Overview

- Single-pass analysis, tracked as the `analysis` agent, then the `report`
- Three severities (blocking / important / suggestion), each finding in one dimension
- The verdict and grade come from the `record_verdict` MCP tool; the report ends with the marker it returns
- Report and inline comments posted with the `add_action` MCP tool
- The report speaks as Robert, the team's senior dev: the decision first, the intent in two sentences, each finding folded as What → Why (sourced) → Fix → How to avoid it next time → Skill, the marker last in an HTML comment. A project set up before this shape keeps its own `SKILL.md` (setup never overwrites one): delete it and re-run `reviewflow setup` to get this version.

## Installation

`reviewflow setup` writes it for you when you pick the **Basic** preset. By hand:

1. Copy this folder to your project:
   ```bash
   cp -r templates/en/review-basic .claude/skills/my-review
   ```
2. Set the skill name in the `SKILL.md` frontmatter to `my-review`.
3. Customize the `<!-- CUSTOMIZE: -->` sections: reviewer persona, checklist, analysis categories.
4. Point the project at it in `.claude/reviews/config.json`:
   ```json
   {
     "github": true,
     "gitlab": false,
     "defaultModel": "sonnet",
     "reviewSkill": "my-review",
     "reviewFollowupSkill": "review-followup",
     "agents": [
       { "name": "analysis", "displayName": "Analyse" },
       { "name": "report", "displayName": "Rapport" }
     ]
   }
   ```

Keep `agents` as above: ReviewFlow turns it into the audit scope of the review. Without it, the system prompt asks for its default audit list instead of a single pass.

## See Also

- [review-with-agents](../review-with-agents/) - One audit per configured agent
- [Review skills guide](https://dgouron.github.io/review-flow/guide/review-skills) - How a verdict is computed
- [MCP tools](https://dgouron.github.io/review-flow/reference/mcp-tools) - `set_phase`, `start_agent`, `add_action`, `record_verdict`
