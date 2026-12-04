# Review reports in Robert's voice — report

Spec: `docs/specs/260-review-report-robert.md` (implemented). Plan: `docs/plans/260-review-report-robert.plan.md`.

## Who writes what in the posted report now

| Part | Written by | Where it comes from |
|------|-----------|---------------------|
| Report path, language, audit scope | system prompt | `claudeInvoker.ts` — unchanged |
| Clerk's role header | system prompt | `orchestratedReviewDirective.ts` — `YOU ARE THE CLERK`, no persona name: the skill carries the voice |
| `[REVIEW_STATS:…]` marker | `record_verdict` | `verdictRecord.ts` — unchanged; the report now prints it as its last line **inside an HTML comment** (`<!-- [REVIEW_STATS:…] -->`), hidden in the rendered comment, found by the parser |
| Findings (orchestrated) | the four lots | lot message now carries Title · What · Why · Source · Rule · Fix · Next time · Skill; suggestions carry a question |
| Rulings | the arbiter | unchanged; its citation becomes the finding's `Binding here` line |
| Report and inline comments | the clerk (orchestrated), the skill (single) | § *Voice — Robert* + § *Report shape* + § *Report*, inside each shipped `SKILL.md`, in its language |
| This repository's reviews | `.claude/skills/review-*`, `auto-review` | persona `.claude/skills/robert/SKILL.md` + shape `.claude/skills/robert/review-report.md` |

The report shape, in every template: decision first (verdict · grade · counts · one clause), Robert's intent line (two sentences, or what is missing), one **Audits** line, one **Profile** line (`Strict` by default, `Guardrail` for legacy paths the team lists), *Do these first*, every 🚨 / ⚠️ folded as What → Why (+ source, + `Binding here`) → Fix → How to avoid it next time → Skill under 12 lines, 💬 suggestions as one-line questions, folds for levels / scope / pre-existing debt / what is done well, the marker last. 40 lines outside the folds. Inline comments: the same moves, flat, short. Mermaid only inside a finding's fold, when a structure is the point. The file and the posted comment are the same text.

## Files changed

| File | Change |
|------|--------|
| `templates/{en,fr}/review-orchestrated/SKILL.md` | Voice + Report shape + worked example; lot message fields; contradiction / arbiter briefs carry them; Step 3 intent and production lines go to the scope fold; Step 9 inline short form; § Report rewritten |
| `templates/{en,fr}/review-basic/SKILL.md`, `review-with-agents/SKILL.md` | persona → Robert; Voice + Report shape + worked example; finding fields; report skeleton; inline short form; 💡 → 💬 suggestion |
| `templates/{en,fr}/followup-basic/SKILL.md` | Voice with the second-pass posture (believe files, weigh the reply, withdraw in one line); report shape (decision, threads table, new issues folded) + worked example; thread replies with the line read; "withdrawn on the author's reply" ruled `withdrawn` |
| `templates/{en,fr}/*/README.md` | one line: the voice, the shape, how a project gets the new version |
| `.claude/skills/robert/review-report.md` | new — the reviewer facet's shape for this repo's skills, with the verdict/grade rule they apply by hand |
| `.claude/skills/robert/SKILL.md` | Reviewer facet row points at `review-report.md` and the review skills |
| `.claude/skills/review-{front,back,fullstack,doc}/SKILL.md` | persona → Robert; pedagogical-lesson blocks and score-first report replaced by the finding block and the skeleton; `[BLOCKING]` inline bodies → short form; marker also written as the last line of the report file |
| `.claude/skills/review-followup/SKILL.md` | persona → Robert, second pass; report skeleton; new-problem inline short form; marker in the file |
| `.claude/skills/auto-review/SKILL.md` | persona → Robert; report skeleton (no marker, local) |
| `src/frameworks/claude/orchestratedReviewDirective.ts` | header `YOU ARE THE CLERK (DAVE)` → `YOU ARE THE CLERK` |

## Contract tests

- `src/tests/acceptance/260-review-report-robert.acceptance.test.ts` — for each shipped template (4) and language (2): the worked example, with its marker placeholder replaced by a real `recordVerdict` marker, parses through `parseReviewOutput` to the same counts, verdict, grade and levels; it opens on the decision with the grade `record_verdict` gives; it folds its finding with a blank line after `</summary>`; the template names Robert and contains no `practicio|practivizio|asana|dave`. 32 tests.
- `reviewOutput.parser.test.ts` — a folded report whose last line is `<!-- [REVIEW_STATS:…] -->` parses to the full stats.
- `orchestratedReviewDirective.test.ts` — the clerk directive names no persona.
- Unchanged and green: `setup.command.test.ts` (each template exists where setup resolves it, contains `record_verdict`, contains no text marker), `skillTemplate.fileSystem.gateway.test.ts`, `verdictRecord.test.ts`.

## Verification

- Leak grep `practicio|practivizio|asana|\bdave\b` (case-insensitive) on `templates/`, `.claude/skills/review-*`, `.claude/skills/auto-review`, `.claude/skills/robert`: 0 match.
- `yarn verify`: typecheck + lint + format + 837 test files / 6810 tests passed.
- `bash scripts/hooks/tests/run-tests.sh`: 29 / 29.
- Not verified on a live review: no ReviewFlow job was run against the new templates.

## Before / after — the review of PR #520

### Before (posted summary comment)

```markdown
## Review PR 520 — changes requested (grade C)

0 blocking, 7 important (1 pre-existing). Audits: architecture, DDD, TDD, SOLID, security. Dependency rule is clean.

1. **XSS via Ember markdown** (`emberChat.view.ts:36`, `shared/format/markdown.ts`): quotes unescaped, link targets unsanitized, injected via innerHTML. Legacy bug, but absent from the report's "legacy bugs kept" list. Fix or record + open a bug.
2. **Sheet open race** (`mergeRequestSheet.controller.ts:100-118`): no latest-request guard.
3. **Untested presenter logic** (`queueRow.presenter.ts:47-51`): approve URL + SLA bar. Partial TDD lot: other queue presenters unchecked.
4. **Pass-through use case** (`explainPullRequest.usecase.ts`): flow sits in `sidePanel.controller.ts:197-213`.
5. **Untyped tracked-MR record in entities** (`sidePanelState.ts:14`) + second divergent parser in gateway `sheetOf`; string `"3"` gives inconsistent panel state.
6. **Ember presentation logic split** between use case and controller; planned presenter missing.
7. **Controller imports another presenter's loose function** (`engineLabelOf`).

Inline comments posted on 1-4. Full report: `.claude/reviews/2026-12-02-MR-520-review.md`.

[REVIEW_STATS:blocking=0:warnings=7:suggestions=0:preexisting=1:verdict=changes:grade=C:levels=fiabilite=C,securite=C,conception=C,lisibilite=A,tests=C,sante=A]
```

Seven one-liners with no why and no source, a pointer to a file nobody opens, and the marker printed in the reader's face.

### After (the same findings, the new shape)

The findings, severities and marker are the original review's; only the rendering changed. The sources are cited by name and section, never by an invented quote.

````markdown
# Code Review — #520 (refactor(dashboard): spec-249 migrate the PR detail panel, the merge request sheet and Ember)

**Changes requested · grade C.** 🚨 0 · ⚠️ 7 · 💬 0 — the dependency rule is clean; one injection sink, one race, and the use-case seam is still in the controllers.

> **Robert** — The PR detail drawer, the merge request sheet and Ember move into the `pullRequestDetail` module (spec 249), with no functional change, so the next lot can delete the legacy. The move is honest; it carries one legacy XSS along and leaves three flows in controllers where nothing but the DOM can test them.

**Audits**: architecture · ddd · tdd · solid · security
**Profile**: Strict — every path

### Do these first

1. **`src/frontend/shared/format/markdown.ts`** — escape quotes, pass link targets through `sanitizeHttpUrl`. *(finding 1)*
2. **`mergeRequestSheet.controller.ts:100`** — drop the answer when a newer request started. *(finding 2)*
3. **`sidePanel.controller.ts`** — import `engineLabelOf` from a shared formatter, not from another presenter. *(finding 7)*

## Findings

<details>
<summary><b>⚠️ 1</b> — Ember answer reaches <code>innerHTML</code> with quotes unescaped and link targets unchecked · <code>…/views/emberChat.view.ts:36</code> · audit <code>security</code></summary>

**What** — `markdownToHtml` escapes `& < >` only and copies link targets into `href` without `sanitizeHttpUrl`; `emberChat.controller.ts:171` sets the result as `innerHTML`.

**Why** — Ember's answer is model output a PR title can steer: `[x](javascript:…)` or a quote breaking out of `href` runs script in the dashboard origin, which can call any `/api` route. Legacy does the same, and the 249 report's *Legacy bugs kept* does not list it.
> OWASP — *Cross Site Scripting Prevention Cheat Sheet*, § Output Encoding for HTML Attribute Contexts and § Dangerous Contexts.

**Fix** — In `markdown.ts`, escape `"` and `'`, run every link target through `sanitizeHttpUrl`, add `rel="noopener noreferrer"`. If it waits, list it in the report and open a bug issue.

**How to avoid it next time** — A migration lot reads every `innerHTML` it re-homes; a test with a hostile answer fails today and pins it.

**Skill** — `/security` — run it on each `innerHTML` the drawer and Ember assign.
</details>

<details>
<summary><b>⚠️ 2</b> — Merge request sheet shows a stale answer when two opens overlap · <code>…/controllers/mergeRequestSheet.controller.ts:100</code> · audit <code>bugs</code></summary>

**What** — `show` awaits the fetch on every open, then writes `content.innerHTML` and opens the sheet, whatever happened meanwhile.

**Why** — Open History for A (slow), then B: A answers last and the sheet shows A — same after a project switch or a close. Legacy read the store synchronously, so this is a regression the 249 deviation did not foresee.
> MDN — *AbortController*: a superseded request is aborted, or its answer ignored.

**Fix** — Keep the id of the latest request; after the `await`, return when it changed. Move the quality-threshold default of `targetGrade()` (`:95-98`) to the use case.

**How to avoid it next time** — Every async controller test opens twice and resolves out of order.
</details>

<details>
<summary><b>⚠️ 3</b> — Approve URL and SLA bar computed with no test that fails without them · <code>…/presenters/queueRow.presenter.ts:47</code> · audit <code>tests</code></summary>

**What** — Lines 47-51 build the approve URL and the SLA bar; no test exercises them, and the TDD lot did not check the other queue presenters.

**Why** — Both are rules a reader sees on every row; changed silently, nothing turns red.
> Kent Beck, *Test-Driven Development by Example* (2002), Part I — the failing test comes before the code that makes it pass.
> Binding here: `CLAUDE.md` § Testing — "Never write production code without a failing test first".

**Fix** — Two cases in `queueRow.presenter.test.ts`: the approve URL of a GitLab and a GitHub row; the SLA bar at, under and over the threshold.

**Skill** — `/tdd` § RED — write the SLA-over case first.
</details>

<details>
<summary><b>⚠️ 4</b> — Explain flow lives in the controller; the use case only forwards · <code>…/usecases/explainPullRequest.usecase.ts:12</code> · audit <code>architecture</code></summary>

**What** — `sidePanel.controller.ts:197-213` owns eligibility, cache policy (`needsBriefRequest`), analytics, the loading transition and stale-answer dropping; the use case calls the gateway.

**Why** — Those rules are testable only through the DOM-bound controller, and a second entry point must copy them.
> Robert C. Martin, *Clean Architecture* (2017), chap. 20 "Business Rules".
> Binding here: `CLAUDE.md` § Key Patterns — Use Case Pattern.

**Fix** — Move the flow into `ExplainPullRequestUseCase` with the state store and the project reader as ports; the controller turns the event into one call.

**Skill** — `/architecture` § Use case — design the ports before moving the code.
</details>

<details>
<summary><b>⚠️ 5</b> — Tracked-MR record untyped in entities, parsed twice, differently · <code>…/entities/sidePanelState.ts:14</code> · audit <code>architecture</code></summary>

**What** — `sidePanelState.ts` holds the tracked MR as an untyped record, and the gateway's `sheetOf` parses it a second way; a string `"3"` yields two different panel states.

**Why** — Two parsers of one payload drift; the panel already disagrees with itself on one input.
> "Every piece of knowledge must have a single, unambiguous, authoritative representation within a system." — Hunt & Thomas, *The Pragmatic Programmer* (1999).
> Binding here: `.claude/rules/coding-standards.md` § TypeScript — Zod schemas at boundaries.

**Fix** — One guard at the gateway boundary; the entity holds its parsed type; `sheetOf` reuses it.
</details>

<details>
<summary><b>⚠️ 6</b> — Ember presentation split between use case and controller; the planned presenter is missing · <code>…/controllers/emberChat.controller.ts</code> · audit <code>architecture</code></summary>

**What** — Formatting of Ember's answer happens partly in the use case, partly in the controller; the presenter the 249 plan names does not exist.

**Why** — A view model nobody owns gets rebuilt in each caller.
> Robert C. Martin, *Clean Architecture* (2017), chap. 23 "Presenters and Humble Objects".
> Binding here: `.claude/rules/coding-standards.md` § Views — the presenter does all presentation logic.

**Fix** — Add `emberChat.presenter.ts` producing `emberChat.viewModel.ts` (including the `SafeHtml` of finding 1); the controller renders it.
</details>

<details>
<summary><b>⚠️ 7</b> — Side panel controller imports another module's presenter helper · <code>…/controllers/sidePanel.controller.ts</code> · audit <code>architecture</code></summary>

**What** — The controller imports the loose function `engineLabelOf` from another presenter.

**Why** — A change to that presenter now breaks a controller of another module; the two no longer change for the same reason.
> Robert C. Martin, *Clean Architecture* (2017), chap. 13 "Component Cohesion" — the Common Closure Principle.

**Fix** — Move `engineLabelOf` to `src/frontend/shared/format/`; both import it from there.
</details>

<details>
<summary>Levels per dimension and scope</summary>

fiabilite C · securite C · conception C · lisibilite A · tests C · sante A
89 files, +7666 / -13 · finding 1 is pre-existing (legacy), re-homed by the migration
</details>

<details>
<summary>What the diff does well</summary>

- The dependency rule holds across the new module.
- Queue changes are additive only; the new seams (`reviewQueueCommand`, `explainingPullRequests`) are explicit.
</details>

<!-- [REVIEW_STATS:blocking=0:warnings=7:suggestions=0:preexisting=1:verdict=changes:grade=C:levels=fiabilite=C,securite=C,conception=C,lisibilite=A,tests=C,sante=A] -->
````

### Inline comment — before / after

Before:

```markdown
**[IMPORTANT] Ember answer rendered through `markdownToHtml` → XSS sink**

`emberChat.view.ts:36`

`markdownToHtml` (shared/format/markdown.ts) escapes only `& < >`, not quotes, and copies link targets into `href="…"` without `sanitizeHttpUrl`. Ember answers are LLM output (prompt-injectable via PR title/description), and the result is set via `innerHTML` in `emberChat.controller.ts:171/176`. A link like `[x](https://a" onmouseover="…)` or `javascript:` runs JS in the dashboard origin, which can call any `/api` endpoint.

Legacy behaves the same, but the 249 report's "Legacy bugs kept" section does not list it.

**Fix**: escape quotes and pass link targets through `sanitizeHttpUrl` (+ `rel="noopener noreferrer"`) in `markdown.ts`; at minimum record it in the report and open a bug issue. Also: the view formats text — convert in a presenter and pass `SafeHtml` via the view model.
```

After:

```markdown
**⚠️ Ember answer reaches `innerHTML` with quotes unescaped and link targets unchecked** · audit `security` · finding 1 of the report

**What** — `markdownToHtml` escapes `& < >` only and copies link targets into `href` unchecked; the controller sets the result as `innerHTML`.
**Why** — A PR title can steer Ember's answer into `javascript:` or a quote-broken `href`: script in the dashboard origin — OWASP XSS Prevention Cheat Sheet, § Dangerous Contexts.
**Fix** — Escape `"` and `'`, run targets through `sanitizeHttpUrl`, add `rel="noopener noreferrer"`. **Next time** — a test with a hostile answer, written first.
```

## What a project must do to get the new templates

`reviewflow setup` copies `templates/<language>/<template>/SKILL.md` into `.claude/skills/review-code/` and `.claude/skills/review-followup/` **only when the file does not exist** (`SkillTemplateFileSystemGateway.writeSkill`); `--force` rewrites the config, not the skills. A project set up before this change keeps its old skills: delete `.claude/skills/review-code/SKILL.md` and `.claude/skills/review-followup/SKILL.md` (after saving any `<!-- CUSTOMIZE -->` edits), then re-run `reviewflow setup` — or copy the template by hand and set `name:` in its frontmatter. Each template's README says so.

## Decisions taken without the product owner

- **Marker inside an HTML comment.** The marker text is exactly what `record_verdict` returns; only its line is wrapped in `<!-- … -->` so the posted comment does not show it. The parser regex reads it there (tested). Conservative alternative rejected: keeping it visible contradicts the target rendering, and the wrapped form is the one practivizio has been feeding ReviewFlow in production.
- **French field labels.** French templates say Quoi / Pourquoi / Correction / La prochaine fois / Skill: nothing parses the labels, and the spec asks for French reports.
- **Severity profile kept minimal.** `Strict` by default, `Guardrail` for paths the team lists (none by default). No code-health tally, no symptom catalogue: the spec asks for the profile line, not the tally.
- **One finding, two homes.** The spec asks for folded findings in the report and the short form inline; the report keeps the full block, the inline comment the short form, so the report stays the complete record when an inline post fails.
- **This repo's skills keep their hand-written marker** (`score=`, `categories=`); they gain the decision line by the same verdict / grade rule the parser applies to their counts, and now write the marker into the report file — which is what ReviewFlow reads (before, it was only in the exit summary).

## Out of scope, signalled

- `src/modules/tribunal/entities/hearing/rolePersonaRoster.ts:25` — the dashboard's tribunal view still names the clerk "Dave" (display persona). Not a posted report; renaming it is a separate scope.
- `templates/*/review-advanced`, `followup-advanced`, `templates/skills/*`, `templates/SKILL.md.template` still use the old shape and text markers; setup does not ship them.
