---
name: naming-audit
description: Audit naming quality (files, folders, functions, classes, types, variables) without reading the code. Takes names as input and reports what is understood from each name alone. Runs in two phases — Phase 1 audits file and folder names (does the path scream the domain, does the suffix match the ReviewFlow layer convention), Phase 2 audits code symbols on Screaming Architecture, Clean Code and Ubiquitous Language, plus a disambiguation test. Useful after a rename or a refactoring, before merging a new module, or when names feel off.
triggers:
  - "naming.*audit"
  - "audit.*naming"
  - "check.*names"
  - "review.*naming"
---

# Naming Audit

Audit naming quality by forcing an interpretation of names **without** reading their content. The gap between "what the name suggests" and "what it actually does" reveals naming failures.

Voice: Robert (`.claude/skills/robert/SKILL.md`) — "naming is thinking made visible": never criticize a name without offering a better one.

Runs as **two sequential phases** over the same scope:

- **Phase 1 — File and folder names**: does the path scream the domain? Does the file's suffix match the ReviewFlow layer convention? Any generic dumping-ground folder?
- **Phase 2 — Symbol names**: functions, classes, types, variables — the three axes (Screaming Architecture, Clean Code, Ubiquitous Language) plus the disambiguation test.

Both phases share the same vocabulary reference (Step 2) and the same anti-sandbagging rule. Each phase produces its own table; a shared cross-name analysis and summary close the report.

## The fundamental principle

> "A good name tells you *what* it does. A great name tells you *why* it exists." — after Robert C. Martin, *Clean Code*

If the role of a file or the purpose of a symbol can be described accurately from its name alone — without opening the file — the naming does its job. If it has to be guessed, the name has failed.

## The disambiguation test (Phase 2 only — intent over mechanism)

A symbol name can **pass the three axes below and still fail.** `StatsPresenter` screams the domain (`Stats`), uses full words, is on-vocabulary — yet it names only *subject + layer* (the **what**), never *why this one exists* (the **intent**). The three axes do not catch this on their own; this test does, and it is the most common blind spot.

Apply it to any name suffixed by a role that legitimately has **siblings** — `*Presenter`, `*Mapper`, `*Handler`, `*Strategy`, `*Service`, `*Policy`, `*Validator`, `*Gateway` (contract):

> If a second one of these existed for the same subject, would the name tell them apart?

If not, the name is **Weak** — a bare `<Subject><Role>` silently claims to be THE only one, while several small, focused presenters or gateways per subject are expected (ISP, SRP). It must carry the *purpose / view it serves*:

- `StatsPresenter` → `ReviewerLeaderboardPresenter` (the view it feeds) — a future `StatsExportPresenter` then reads distinctly. `frontend-coding-standards.md` asks the same: "name by **intent** (`QueueSummaryPresenter`), not by subject + layer, when a module has several".
- `ReviewService` → `ReviewTriggerService` / `ReviewRecoveryService` (one reason to change each).
- `ThreadGateway` → `ThreadFetchGateway` / `ThreadActionGateway`.

Keep the bare `<Subject><Role>` only when exactly one will ever plausibly exist. A Weak verdict MUST propose a concrete intent-revealing rename (same anti-sandbagging rule as the axes).

**The audit is a blind test.** Never read the file content during this skill. Never use `Read` on the target files. Only operate on the names — file paths, folder segments, exported symbols, type names. The value of the audit dies the moment you peek at the implementation.

## Activation

Four input modes:

### Mode 1: Inline list

```
/naming-audit "fetchThreads, reviewQueuePresenter, ThreadGateway, ThreadsInHttpGateway"
```

A comma- or newline-separated list. Auto-detect the phase per item: an item containing `/` or a file extension (`.ts`) is a **Phase 1** (file) item; a bare identifier is a **Phase 2** (symbol) item. Mixed lists are fine.

### Mode 2: Backend scope scan

```
/naming-audit src/modules/tracking/
/naming-audit src/modules/review-execution/usecases/
```

`Glob` the scope for `*.ts` paths (Phase 1), then `Grep` `^export (class|interface|function|const|type|abstract)` to collect symbol names (Phase 2) — **without reading the rest of the file**.

### Mode 3: Frontend scope scan

```
/naming-audit src/frontend/modules/reviewQueue/
```

Same as Mode 2 on `src/frontend/`, judged against `frontend-coding-standards.md` (suffixes `.main.ts`, `.composition.ts`, `.viewModel.ts`, `.view.ts`, `.controller.ts`, `.<transport>.gateway.ts`).

### Mode 4: Cross-layer concept

```
/naming-audit ReviewRequest
/naming-audit Thread
```

Audit one concept wherever it appears — backend modules, the frontend, the MCP tools, the CLI — in one report. Highlight vocabulary divergences: a concept shared by the server and the dashboard must share its language (`ReviewRequest` in the domain, `MergeRequest` / `PullRequest` only where the platform speaks).

### Phase flags (optional, modes 2–4)

```
/naming-audit --files-only src/modules/tracking/
/naming-audit --symbols-only src/frontend/modules/reviewQueue/
```

## Workflow

### Step 1: Collect names

- **Phase 1 (files/folders)**: `Glob` the scope for `*.ts`. Collect the relative path and its folder segments. Do NOT read file bodies, do NOT grep exports yet — this phase judges paths only.
- **Phase 2 (symbols)**: on the same file set, `Grep` `^export (class|interface|function|const|type|abstract)` to collect exported names. Do NOT read file bodies.
- Mode 1: parse the inline list, route each item by shape.
- Mode 4: repeat both phases wherever the concept appears (`Grep` the concept name across `src/`, excluding `src/tests/`).

### Step 2: Establish the vocabulary reference

Before judging any name, pin down the expected vocabulary, so the Ubiquitous Language axis has authority instead of guesswork. Shared by both phases.

- **Glossary — authoritative**: `docs/reference/ubiquitous-language.md` (`ReviewRequest`, `ReviewAction`, `ExecutionContext`, `ReviewJob`, `ReviewRequestTracking`, `Thread`, …). Read it — it is the reference, not an audit target. Prefer its canonical terms, aliases and deprecated forms.
- **Bounded contexts**: the module folders of `src/modules/` and `src/frontend/modules/` name the contexts; `docs/ddd/` holds the event-storming material when a term needs more context.
- **No entry for a term**: judge consistency against the sibling names already in the module. Do not invent canonical terms the project has not adopted — list the term under *Vocabulary gaps*.
- **Layer suffix convention**: `.claude/rules/coding-standards.md` § File Suffix Patterns (backend) and `frontend-coding-standards.md` § Naming (frontend). Phase 1 checks each file's suffix against them.

Classify each name on the Ubiquitous Language axis:

- a **canonical domain term** (or a clean derivative) ✅
- a **technical or platform artifact** where a domain term is expected ⚠
- an **inconsistent variant** of a term the codebase already uses ⚠/❌
- **unknown** vocabulary (glossary candidate, or drift) 📋

### Step 3 — Phase 1: audit file and folder names

For each path, write **two** things:

1. **Interpretation**: what the path *suggests* about the file's role and domain, from its segments and extension alone. One sentence.
2. **Verdict** per axis (Pass / Weak / Fail):
   - **Screaming Architecture**: do the folder segments reveal the bounded context and the layer (`modules/tracking/usecases/`) or a generic technical bucket (`common/`, `misc/`, `utils/`)? Is the suffix the one the layer convention prescribes (`.usecase.ts`, `.gateway.ts`, `.presenter.ts`, …) rather than a bare `.ts`?
   - **Clean Code**: camelCase file name (the ReviewFlow convention — never kebab-case), no abbreviation, and — critically — does the file name match (or clearly derive from) its main exported symbol? A file exporting `ThreadFetchGateway` is not named `helpers.ts`; an `index.ts` is a barrel, forbidden here (`no-barrel-exports.sh`).
   - **Ubiquitous Language**: do the segments and the file name use the glossary vocabulary, consistently with sibling files?
3. **Generic dumping-ground check**: flag `utils/`, `helpers/`, `common/`, `misc/`, `lib/` (or a bare `util` / `helper` suffix) as **Weak** unless the project's own layout sanctions that bucket (`src/shared/foundation/`, `src/shared/services/`, `src/frontend/shared/` are sanctioned — check `coding-standards.md` and `frontend-coding-standards.md` before flagging).

> Same anti-sandbagging rule as Phase 2: a Weak or Fail verdict MUST propose a concrete alternative path or suffix.

### Step 4 — Phase 2: audit symbol names

For each symbol, write **two** things:

1. **Interpretation**: what the name *suggests*, from its letters alone. One sentence. If ambiguous, say so — that is already a finding.
2. **Verdict** per axis (Pass / Weak / Fail):
   - **Screaming Architecture**: does the name scream the domain (business intent) or the framework (technical)?
   - **Clean Code**: full words, no abbreviation, no single letter, intention-revealing, no `I` prefix, no `Type` suffix?
   - **Ubiquitous Language**: from the glossary? Consistent with sibling names in the module?

> **Mandatory alternative (anti-sandbagging), both phases**: any **Weak** or **Fail** verdict MUST carry a concrete proposed name — `current → suggested`, the axis it fixes, and a one-line why. A criticism without a better name on the table is not a finding: if no genuinely clearer name exists, the verdict is **Pass**. "Could be clearer" / "a bit generic" with no replacement is forbidden. The corollary: a name with no proposable improvement scores Pass on all three axes, and the audit says so plainly.

Then apply the disambiguation test to every role-suffixed symbol.

### Step 5: Cross-name analysis

After both phases, look at the collection as a whole:

- **File ↔ symbol consistency**: does each file's name match the symbol it primarily exports? A mismatch (`reviewHelpers.ts` exporting `formatReviewDuration`) is a Phase 1 finding even if the symbol passes Phase 2.
- **Intent vs mechanism**: role-suffixed names that name only `<Subject><Role>` → Weak unless exactly one will ever exist; propose the intent-revealing rename.
- **Vocabulary consistency**: the same concept named differently across files (`reviewRequest` vs `mergeRequest` vs `mr` in domain code — pick the glossary term).
- **Layer leakage**: technical layer names bleeding into domain names (`ReviewDto` used as the entity, `GitLabMergeRequest` inside a use case).
- **Synonyms without reason**: `get` vs `fetch` vs `load` vs `retrieve` — one per module unless they mean different things (`fetch` for I/O through a gateway, `get` for a local read is a fine split when applied consistently).
- **Transport artifacts in domain names**: `*Dto`, `*Payload`, `*Http`, `*Cli` where a plain domain name belongs — confine them to the gateway that owns the transport.

### Step 6: Produce the report

- Mode 1: display inline.
- Modes 2–4: display inline and save to `.claude/reviews/naming-audit-<scope>.md` (gitignored, next to the reviewer's reports — the audit is feedback, not a committed artifact).

## Output format

```markdown
# Naming Audit — [Scope]

*Date: YYYY-MM-DD*
*Phases run: [Phase 1 + Phase 2 | Phase 1 only | Phase 2 only]*
*Vocabulary reference: docs/reference/ubiquitous-language.md*

---

## Phase 1 — File & folder names

| Path | Interpretation | Screaming Arch | Clean Code | Ubiquitous | Overall |
|------|---------------|----------------|------------|------------|---------|
| `src/modules/tracking/usecases/tracking/recordPush.usecase.ts` | "Use case recording a push on a tracked review request" | Pass — context + layer in the path | Pass — matches its export | Pass | ✅ |
| `src/modules/tracking/utils/helpers.ts` | "Grab-bag of unrelated helpers" | **Fail — generic bucket, no layer suffix** | Weak — says nothing about its content | N/A | ❌ |

## Phase 2 — Symbol names

| Name | Interpretation | Screaming Arch | Clean Code | Ubiquitous | Overall |
|------|---------------|----------------|------------|------------|---------|
| `fetchThreads` | "Fetch the threads of a review request" | Pass | Pass | Pass — `Thread` is a glossary term | ✅ |
| `MrStatsPresenter` | "Presenter of stats about a merge request" | Pass | **Fail — `Mr` abbreviation** | **Weak — `ReviewRequest` is the domain term** | ❌ → `ReviewRequestDiffStatsPresenter` |

---

## Cross-name analysis

### File ↔ symbol consistency
| File | Main export | Mismatch | Fix |

### Vocabulary consistency
| Concept | Variants found | Recommendation |

### Layer leakage
| Name | Leak | Fix |

### Synonyms without reason
| Synonyms | Files involved | Suggestion |

### Transport artifacts in domain names
| Name | Location | Recommendation |

---

## Summary

### Phase 1 — Files & folders
- Paths audited: [N] · Pass [X] ([%]) · Weak [Y] ([%]) · Fail [Z] ([%])

### Phase 2 — Symbols
- Names audited: [N] · Pass [X] ([%]) · Weak [Y] ([%]) · Fail [Z] ([%])

### Top issues
1. [Name/pattern] — [why it fails, one sentence]

### Top wins
1. [Name] — [why it works, one sentence]

### Vocabulary gaps
Terms used in names but absent from `docs/reference/ubiquitous-language.md` — glossary candidates or drift.
```

## The three axes in detail

### Screaming Architecture

From *Clean Architecture* (Robert C. Martin): "the architecture should scream the use cases of the system, not the framework."

| Pass | Fail |
|------|------|
| `src/modules/tracking/usecases/tracking/parkMergeRequests.usecase.ts` | `src/modules/tracking/misc/park.ts` |
| `src/frontend/modules/reviewQueue/interface-adapters/presenters/queueSummary.presenter.ts` | `src/frontend/modules/reviewQueue/components/Summary.ts` |
| `createReviewJob` | `ReviewController` used as a domain name |
| `reviewRequestVisibility` | `reviewRequestDto` in a use case |

### Clean Code (naming rules)

From *Clean Code* (Robert C. Martin), aligned with `coding-standards.md`:

- Intention-revealing, pronounceable, searchable names
- No disinformation (`threadList` that is a `Set`)
- No encoding (`m_`, Hungarian notation)
- **No abbreviations, no single letters** — `existing`, `index`, `context`, `gateway`; never `ex`, `i`, `ctx`, `gw`
- **No `I` prefix on interfaces** — `ThreadFetchGateway`, not `IThreadFetchGateway`
- **No `Type` suffix on types** — `ReviewContext`, not `ReviewContextType`
- **A file name reveals its content** — no barrel `index.ts`, no `helpers.ts`

| Pass | Fail |
|------|------|
| `threadFetch.gitlab.gateway.ts` (matches `GitLabThreadFetchGateway`) | `thrdGw.ts` |
| `existingReviewRequest` | `existRR` |
| `for (const thread of threads)` | `for (const t of ts)` |

### Ubiquitous Language

From *Domain-Driven Design* (Eric Evans): domain terms are used **consistently** in code, UI, tests and docs — in file paths as much as in symbols.

- `docs/reference/ubiquitous-language.md` is authoritative; otherwise judge against sibling names. Do not invent canonical terms.
- Platform vocabulary (`MergeRequest`, `PullRequest`, `mr`, `pr`) belongs to the platform adapters and to user-facing text; domain code says `ReviewRequest`. Where the existing code already uses the platform term in the domain (legacy), flag it as Weak with the rename, never as an urgent fix.
- Identifiers read in one language (English); a stray French token in an identifier is a finding (user-facing French text lives in strings, not names).

| Pass | Fail |
|------|------|
| `ReviewRequest` (glossary term) | `Rr`, `ReqReview` |
| `blockingThread` (term used across the codebase) | `stuckThread` (undocumented synonym) |
| Same term across server and dashboard: `ReviewJob` | `ReviewJob` (server) vs `ReviewTask` (dashboard) for the same concept |

## Rules

- **Blind**: NEVER read the target files, in either phase. `Read` is forbidden on audited files. `Grep` is allowed only to extract exported names (no body). **Exception**: the glossary and the naming conventions (`coding-standards.md`, `frontend-coding-standards.md`) MUST be read — they are the reference, not audit targets.
- **Honest interpretation**: write what the name *actually* suggests. Ambiguity is a finding.
- **Two phases, one report**: each phase has its own table; the cross-name analysis and summary are shared.
- **No prescription without diagnosis**: suggest a rename only after explaining why the current name fails.
- **Respect exceptions**: HTTP verbs in route handlers; universally known acronyms (`URL`, `HTTP`, `ID`, `API`, `MCP`, `CLI`, `SLA`, `JSON`); a sanctioned bucket folder. **Not an exception here**: loop indices `i`, `j` — the ReviewFlow full-words rule wins over the usual Clean Code tolerance.
- **Feedback, not gatekeeping**: the audit produces recommendations; it never blocks a merge or a commit, and it renames nothing itself (a rename is a `/refactoring` move, in its own commit).

## Invocation examples

```
/naming-audit "ThreadFetchGateway, fetchThreads, StatsPresenter"
/naming-audit src/modules/tracking/
/naming-audit --files-only src/modules/review-execution/
/naming-audit --symbols-only src/frontend/modules/reviewQueue/
/naming-audit ReviewRequest            # cross-layer concept audit
```

## When to use

- Before merging a new module (design review)
- After a big rename or refactoring (regression check) — `/refactoring-campaign` runs it at each milestone
- During a code review when names feel off but the reason is hard to say
- When onboarding — if the module reads from its names alone, a human can read it too
- When the domain vocabulary drifts (the product moved, the code lags)
- Alongside `/auto-review` or the review skills, on the symbols a diff introduces

## When NOT to use

- On test files (`describe` = context, `it` = behavior — their own conventions)
- On config files (`vitest.config.ts`, `stryker.config.json`, `.oxlintrc.json`) — framework-imposed names
- On generated or inferred names (`z.infer` types named by their schema)
- For behavior analysis — this skill audits names only. Use `/auto-review` or the `reviewer` agent for implementation quality.
