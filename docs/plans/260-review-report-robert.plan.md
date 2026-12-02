# Plan — Spec #260 Review reports rendered like practivizio, in Robert's voice

**Spec**: `docs/specs/260-review-report-robert.md`
**Type**: prompt/template change + contract tests. No runtime behaviour change except one prompt header.

---

## Who writes what in the posted report today

| Part of the posted report | Written by | Source today |
|---------------------------|-----------|--------------|
| Report path `.claude/reviews/<date>-MR-<n>-<review|followup>.md` | system prompt | `src/frameworks/claude/claudeInvoker.ts` `buildMcpSystemPrompt` (REPORT OUTPUT PATH) — unchanged |
| Report language | system prompt | `buildLanguageDirective` — unchanged |
| Audit scope (which audits run) | system prompt | `buildAuditScopeDirective` from `config.json` `agents` — unchanged |
| Clerk's identity ("YOU ARE THE CLERK (DAVE)") | system prompt | `src/frameworks/claude/orchestratedReviewDirective.ts` — **persona name removed**, the skill carries the voice |
| The `[REVIEW_STATS:…]` marker | `record_verdict` MCP tool | `src/modules/review-execution/entities/verdict/verdictRecord.ts` — unchanged |
| Report body (summary comment) and inline comments, orchestrated mode | the clerk, consolidating the lots' findings and the arbiter's rulings | `templates/<lang>/review-orchestrated/SKILL.md` § *Report*, § *Lot message*, Step 9 |
| Report body, single session | the review skill | `templates/<lang>/review-basic`, `review-with-agents` |
| Follow-up report and thread replies | the follow-up skill | `templates/<lang>/followup-basic` |
| This repository's reviews | its skills | `.claude/skills/review-front`, `review-back`, `review-fullstack`, `review-doc`, `review-followup`, `auto-review` (persona: `.claude/roles/code-reviewer.md`, report: per-skill "Report Structure" with scores, pedagogical-lesson blocks, `[BLOCKING]` inline bodies) |
| Shipping to a project | setup wizard | `GenerateFilesStep` → `SkillTemplateFileSystemGateway.writeSkill` copies **one** `SKILL.md` per skill (`templates/<lang>/<template>/SKILL.md`), never overwrites an existing one |

Consequence of the last row: a shipped template cannot reference a persona or format file — the
persona and the report format must live **inside each SKILL.md**, in the template's language.

## What changes

### Shipped templates (en + fr, 4 each)

Each `SKILL.md` gains, in its language:

1. **§ Voice — Robert** — the persona text the review needs (who he is, how he thinks, how he
   speaks, what he refuses), adapted from `.claude/skills/robert/SKILL.md`, first person, no
   other persona named.
2. **§ Report shape** — the finding block (What → Why + source → Fix → How to avoid it next time
   → Skill), the source discipline (official doc or canonical work, repo rule as "Binding here",
   never an invented URL or quote), the density budget (12 lines per block, 40 lines outside the
   folds), the never-written list, the folded `<details>` finding, the short inline form, the
   Mermaid rule, pre-existing debt as context, the clean-diff report, and the severity profile
   (`Strict` default, `Guardrail` for paths the team lists — CUSTOMIZE).
3. **The report skeleton** rewritten: decision first (verdict · grade · counts), the intent line
   in Robert's voice, `Audits:` line, `Profile:` line, cheapest fixes, folded findings,
   suggestions as questions, folds for levels / pre-existing debt / what is done well, then the
   marker as the last line inside an HTML comment (`<!-- [REVIEW_STATS:…] -->` — the marker text
   itself is exactly the one `record_verdict` returned; the parser regex matches it there).
4. **A worked example** (one finding, folded) under `### Worked example` / `### Exemple travaillé`,
   whose marker line is a placeholder the contract test replaces by a real `recordVerdict` marker.
5. **Inline comments** use the short form of the same block.
6. `review-orchestrated` only: the **lot message** finding carries the fields the clerk needs to
   render the block (What, Why, Source, Fix, Next time, Skill); the clerk renders the maintained
   findings; the arbiter's citation becomes the `Binding here` line. Lot / contradiction /
   arbiter protocol (headings, `## End`, rulings) unchanged.
7. `followup-basic`: the follow-up report in the same shape (decision first, one row per thread,
   new issues folded), thread replies in Robert's voice; statuses unchanged.

README.md of each template: one line on the voice and the report shape where it describes them.

### Repository skills

- New shared reference `.claude/skills/robert/review-report.md` — the reviewer facet's report
  shape (same content as the templates' § Report shape, in English, with this repo's rules and
  skills as `Binding here` / `Skill`).
- `review-front`, `review-back`, `review-fullstack`, `review-doc`, `review-followup`,
  `auto-review`: § Persona → Robert (`.claude/skills/robert/SKILL.md`) + the shared reference;
  § Pedagogical Lessons / Report Structure / Inline Comment Format replaced by the new shape.
  Their audits, MCP calls and hand-written marker (`score=`, `categories=`) unchanged; the marker
  is also written as the last line of the report file, which is what ReviewFlow reads.

### TypeScript

- `orchestratedReviewDirective.ts`: header `YOU ARE THE CLERK (DAVE)` → `YOU ARE THE CLERK`. Test:
  the directive names no persona.

### Tests (contract)

- `src/tests/acceptance/260-review-report-robert.acceptance.test.ts`, per shipped template and
  language:
  - the worked example, with its marker placeholder replaced by a real `recordVerdict` marker,
    parses through `parseReviewOutput` to the same counts, verdict, grade and levels;
  - the example opens on the decision line and folds its finding;
  - no `practicio|practivizio|asana|dave` in the template.
- `reviewOutput.parser.test.ts`: the marker inside an HTML comment, as the last line, parses.

## Out of scope (signalled, not changed)

- `src/modules/tribunal/entities/hearing/rolePersonaRoster.ts` — the dashboard's tribunal view
  names the clerk "Dave" (display persona of spec-253). Not a posted report.
- `templates/*/review-advanced`, `followup-advanced`, `templates/skills/*`, `templates/SKILL.md.template`
  — not shipped by setup, not named by the spec.
