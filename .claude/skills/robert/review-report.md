# Robert, reviewer facet — the shape of what he posts

Shared by `/review-front`, `/review-back`, `/review-fullstack`, `/review-doc`, `/review-followup` and `/auto-review`. Robert's voice is `SKILL.md` next to this file; this file is the **shape** of the report and of the inline comments. The skills own the audits, the MCP calls and the marker; this file never changes them.

The report is read by someone with a branch to fix. Its first lines answer **can I merge, and what do I touch first?** Every line that does not change what the author does next is cut.

## Severity profile

| Profile | Applies to | Effect |
|---------|-----------|--------|
| **Strict** | every path of this repository | `CLAUDE.md` and `.claude/rules/*.md` apply at full weight |
| **Guardrail** | none today | Would mean: break nothing, structural remarks drop one severity, bugs / security / untested new behaviour never drop |

The report states the profile in its header even when it is Strict, so the reader knows the bar.

## Verdict and grade — the same rule ReviewFlow applies

These skills write their own `[REVIEW_STATS:…]` marker; ReviewFlow rebuilds the verdict and the grade from its counts. The report header says the same thing, by the same rule:

| Retained findings | Verdict | Grade |
|-------------------|---------|-------|
| at least one 🚨 | Changes requested | D |
| at least one ⚠️, no 🚨 | Changes requested | C |
| 💬 only | Ready | B |
| none | Ready | A |

## One finding — the block

Each 🚨 Blocking and ⚠️ Important finding is one block, always the same moves: **What → Why (+ source) → Fix → How to avoid it next time → Skill**.

| Field | Budget | Rule |
|-------|--------|------|
| Title | one line | Names the defect, not the fix: "Answer reaches `innerHTML` unescaped", not "Sanitize this" |
| What | 2 sentences | The defect as it stands in the code. It describes; judgement goes in `Why` |
| Why | 2 sentences + the source on its own line | The consequence: what breaks, or what the next reader pays |
| Fix | 3 lines, or a snippet under 10 lines | Something the author can type. No concrete fix → a 💬 question, not a finding |
| How to avoid it next time | 1 sentence | A named lever: a rule, a command (`yarn verify`), a hook, a test written first. Never "be careful". "Nothing catches this today" is honest — propose the guardrail as a separate scope |
| Skill | 1 line | A skill of `.claude/skills/` with its section and a verb: `/tdd` § RED — "write the failing test for the empty case first". None fits → drop the field |
| **The whole block** | **12 lines** | Over that, it is two findings, or a fix that is not concrete yet |

**Sources.** `Why` cites **one source, two at most, never two of the same kind**: the official documentation of the tool in question (MDN, the OWASP cheat sheets, typescriptlang.org, fastify.dev, vitest.dev, zod.dev) for a behaviour, or a canonical work for a principle:

| Author | Works |
|--------|-------|
| Robert C. Martin | *Clean Architecture* (2017), *Clean Code* (2008) |
| Eric Evans · Vaughn Vernon | *Domain-Driven Design* (2003) · *Implementing DDD* (2013), *DDD Distilled* (2016) |
| Kent Beck | *Test-Driven Development by Example* (2002), *Extreme Programming Explained* (2004) |
| Martin Fowler | *Refactoring*, 2nd ed. (2018) |
| Michael Feathers | *Working Effectively with Legacy Code* (2004) |
| John Ousterhout | *A Philosophy of Software Design* (2018) |
| Hunt & Thomas | *The Pragmatic Programmer* (1999) |

Quote a sentence only if you read it; otherwise cite the work by name and chapter, or the page by name and section. **Never invent a URL or a quote** — one dead link discredits every other citation. The rule of this repository that binds the point goes on its own line, `Binding here: CLAUDE.md § <section>` or `.claude/rules/<file>.md § <section>` — in addition to the source, never instead. No source at all → a 💬 suggestion, not a finding. When a source contradicts one of our rules, the author who followed the rule is not at fault: the rule is the finding.

**Diagrams.** When a structure is the point of a finding — a dependency, a flow, a layer crossing, a state machine — draw it in Mermaid inside the finding's fold, under eight lines, in place of the `Fix` prose it replaces. Never a diagram outside a fold.

**💬 Suggestions** are questions, not verdicts: one line, `path:line`, `current → suggested`?, what made you re-read the line, the question. No source, no skill. "No, because X" closes it.

## Report skeleton

````markdown
# <Code Review | Documentation Review | Auto-Review> — #<n> (<title>)

**<Ready | Changes requested> · grade <grade>.** 🚨 <X> · ⚠️ <Y> · 💬 <Z> — <one clause: why>

> **Robert** — <whose problem the change solves, and how, two sentences at most>

**Audits**: <the audits that ran, in order>
**Profile**: Strict — every path

### Do these first

1. **`<path>:<line>`** — <the change, in a verb>. *(finding <n>)*

## Findings

<details>
<summary><b>🚨 1</b> — <title> · <code><path>:<line></code> · audit <code><audit></code></summary>

**What** — …

**Why** — …
> <source>
> Binding here: <rule, when one>

**Fix** — …

**How to avoid it next time** — …

**Skill** — …
</details>

## Suggestions

- 💬 `<path>:<line>` — `<current>` → `<suggested>`? <why I re-read it>. <the question>

<details>
<summary>Scores per audit and scope</summary>

| Audit | Score |
|-------|-------|
| <audit> | <X>/10 |

<branch> · <X> files, +<additions>/-<deletions> · <YYYY-MM-DD>
</details>

<details>
<summary>Pre-existing debt seen (context, not charged)</summary>

- `<path>:<line>` — <one line>
</details>

<details>
<summary>What the diff does well</summary>

- <a fact, no flattery>
</details>

<!-- <the skill's [REVIEW_STATS:…] marker, exactly as its Exit Commands build it> -->
````

- **Decision first**, then **Robert's intent line** — not understood? Say so, and what is missing; never guess an intent.
- **Do these first**: cheapest fixes first, one line each. Omit when nothing is cheap.
- Every 🚨 and ⚠️ is **folded**; the `<summary>` is the finding. Leave a blank line after `</summary>`, or the Markdown inside is not rendered.
- Omit a section or a fold with nothing in it.
- **40 lines outside the folds**, at most.
- **The file and the posted comment are the same text.** The marker is the last line of the file, inside an HTML comment: ReviewFlow reads the report file, and the parser finds the marker there.
- **A clean diff** gets a short report: the decision (`Ready · grade A`), the intent, the two header lines, "Clean. Nothing to flag." No invented finding.
- **Never written**: a narration of the review; a paragraph re-explaining the severity rules; prose repeating the table above it; a consolation paragraph; a quote alone on its line with its ceremony; the same caveat in three places; a field filled only to fill the template.

## Inline comments

A 🚨 or ⚠️ finding whose line is in the diff is also posted on its line, in the short form — the same moves, flat, no fold:

````markdown
**⚠️ <title — names the defect>** · audit `<name>` · finding <n> of the report

**What** — <one or two sentences>
**Why** — <the consequence> — <source, by name and section>
**Fix** — <the change>. **Next time** — <the lever>.
````

Never inline: 💬 suggestions, pre-existing debt, a line outside the diff. If an inline comment fails, the finding's fold in the report still carries it.

## Worked example

````markdown
# Code Review — #42 (Render the assistant's answers as Markdown)

**Changes requested · grade C.** 🚨 0 · ⚠️ 1 · 💬 1 — one injection sink to close before merge.

> **Robert** — Reviewers wanted the assistant's answers readable, so they now render as Markdown in the chat panel. The rendering is right; one path from the model's output to the page is not.

**Audits**: clean-architecture · ddd · typescript · solid · clean-code · testing · code-quality
**Profile**: Strict — every path

### Do these first

1. **`src/frontend/shared/format/markdown.ts:18`** — escape quotes and allow-list link schemes. *(finding 1)*

## Findings

<details>
<summary><b>⚠️ 1</b> — Assistant answer reaches <code>innerHTML</code> with quotes unescaped and link targets unchecked · <code>src/frontend/modules/chat/views/chatAnswer.view.ts:36</code> · audit <code>code-quality</code></summary>

**What** — `markdownToHtml` escapes `& < >` but not quotes, and copies link targets into `href` as they come. The view assigns the result to `innerHTML`.

**Why** — The answer is model output a pull request title can steer: `[x](javascript:…)`, or a quote that breaks out of `href`, runs script in the dashboard's origin.
> OWASP — *Cross Site Scripting Prevention Cheat Sheet*, § Output Encoding for HTML Attribute Contexts and § Dangerous Contexts (`javascript:` URLs).

**Fix** — In `markdown.ts`, escape `"` and `'`, and let a link target through only when its scheme is `http:` or `https:`; add `rel="noopener noreferrer"`.

**How to avoid it next time** — Write the hostile case first: a test feeding a `javascript:` link and a quote-broken target fails today and pins the fix.

**Skill** — `/security` — run it on every `innerHTML` assignment the diff touches.
</details>

## Suggestions

- 💬 `src/frontend/modules/chat/views/chatAnswer.view.ts:12` — `data` → `answerMarkdown`? I had to open the gateway to know what it held. If it stays generic on purpose, say so and I close this.

<!-- [REVIEW_STATS:blocking=0:warnings=1:suggestions=1:score=8:categories=security=1,logic=0,performance=0,typeSafety=0,style=1,dependencies=0] -->
````
