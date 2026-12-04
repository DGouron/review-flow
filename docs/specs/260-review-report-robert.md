# Render review reports like practivizio, in Robert's voice

## Status: implemented

## Context

The review ReviewFlow posted on pull request #520 is a dense list ("## Review PR 520 — changes requested (grade C)", seven one-line items, a stats marker) that the product owner finds hard to read and unpleasant. The practivizio harness (`/Users/dgouron/Projets/practivizio-app/.claude/skills/practicio-review-code/` with `persona/persona.md` and `references/feedback-format.md`, `references/severity-model.md`, `references/code-health-probes.md`; and `practicio-review-followup/`) produces clean reports: the decision first, one intent line, each finding as What → Why (sourced) → Fix and how to avoid it next time → Skill, a strict density budget, findings folded, diagrams only where a structure is the point, and one consistent senior-dev voice. ReviewFlow adopts that rendering for the reviews it posts, in the voice of Robert (`.claude/skills/robert/SKILL.md`), the persona that replaced Dave.

## Rules

### Scope

- every review skill ReviewFlow ships to projects renders its report this way: `templates/en/*` and `templates/fr/*` (`review-orchestrated`, `review-basic`, `review-with-agents`, `followup-basic`), including the roles of the orchestrated review that write the posted report (clerk and arbiter, and the lot outputs they consolidate)
- the review skills of this repository (`.claude/skills/review-front`, `review-back`, `review-fullstack`, `review-doc`, `review-followup`, `auto-review`) render the same way
- practivizio-specific content is not brought: apps matrix, Asana, team composition gate, stacked pull request policy, factory, people other than the persona

### Report shape

- the summary comment leads with the decision (verdict and grade) and the business intent of the pull request in two sentences at most
- the header states the audits that ran and the severity profile applied, in one line each
- each finding follows What → Why (with a citable source or a project rule) → Fix and how to avoid it next time → related skill, within the practivizio density budget; findings are folded (`<details>`) in the report, the visible part stays short
- inline comments use the same finding shape, short form
- a diagram (Mermaid) is used only when a structure is the point of a finding, inside its fold
- pre-existing debt the diff only touches mechanically is context, never charged to the diff
- the full report file and the posted comment are consistent

### Voice

- the whole report speaks as Robert, first person, as defined by `.claude/skills/robert/SKILL.md`: direct, dry, warm underneath, always the why, no flattery, no invented findings, a clean diff is said to be clean
- the shipped templates carry the persona text they need (a project receiving the templates does not have ReviewFlow's `.claude/skills/robert`), in English for `templates/en` and in French for `templates/fr`

### Contracts that must not change

- the machine-read markers keep their exact syntax and meaning: `[REVIEW_STATS:…]` and every marker in `docs/reference/markers.md`, the verdict recording and the MCP tools in `docs/reference/mcp-tools.md`; `src/modules/statistics-insights/entities/stats/reviewOutput.parser.ts` and `src/modules/review-execution/entities/verdict/verdictRecord.ts` keep parsing every report
- the report file location and naming stay the same
- the setup that ships the templates to a project keeps working (`yarn test:ci` incl. setup and template tests)

## Scenarios

- decision first: {review of a PR with 0 blocking, 7 important} → the comment opens on the verdict and grade, then the intent line, then the folded findings
- finding shape: {an XSS finding} → What, Why with a cited source, Fix + how to avoid it, related skill, folded
- voice: {any report} → first-person Robert voice, no mention of Dave
- clean diff: {PR with no finding} → short report saying it is clean, no invented finding
- markers intact: {report produced by the new template} → `reviewOutput.parser.ts` extracts the same stats as before
- french project: {project using `templates/fr`} → report and persona in French
- no practivizio leak: {search `practicio`, `practivizio`, `Asana`, `Dave` in `templates/` and `.claude/skills/review-*`} → 0 match
