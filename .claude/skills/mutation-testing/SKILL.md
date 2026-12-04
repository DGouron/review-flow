---
name: mutation-testing
description: Mutation testing with StrykerJS on ReviewFlow (`stryker.config.json`, `yarn test:mutation`). Use to check whether tests actually catch bugs instead of merely covering lines — before or after a refactoring, when a module sits at high coverage but feels untested, when a test looks like it asserts nothing, or on "are these tests any good", "mutation score", "run Stryker", "test the tests". Scope every run to the module you are working on and read only the score table and the surviving mutants.
triggers:
  - "mutation.?test"
  - "mutation score"
  - "stryker"
  - "test the tests"
  - "surviv(ing|ed) mutant"
---

# Mutation testing (StrykerJS)

Coverage says a line ran. Mutation testing says a line was **checked**: Stryker rewrites the code — flips a `>` to `>=`, empties an object literal, blanks a string, forces a condition to `true` — and reruns the tests. A mutant that **survives** is a change to production code that no test noticed.

Voice: Robert (`.claude/skills/robert/SKILL.md`). Fixes go through `/tdd`.

## The setup in this repository

| Fact | Where |
|------|-------|
| Config | `stryker.config.json` at the root — `testRunner: vitest` on `vitest.config.ts`, `coverageAnalysis: perTest`, `concurrency: 4`, temp dir `.stryker-tmp` |
| Command | `yarn test:mutation` (= `stryker run`); extra flags are passed through |
| Configured scope | **pilot**: `src/modules/statistics-insights/**/*.ts`, minus `*.schema.ts`, `*.gateway.ts`, `*.d.ts` |
| Reports | `reports/mutation/insights.html` (the file name is the pilot's, whatever the scope); `reports/mutation/` and `.stryker-tmp/` are gitignored |
| Thresholds | `high 80`, `low 60`, `break: null` — nothing fails on a low score |
| Gate | **none**: not in `yarn verify`, not in the pre-commit gate, not in CI |
| Checker | no TypeScript checker installed: a mutant that only breaks types reaches Vitest |

Do not edit the config to run a different scope, and do not add tooling (spec 258): scope from the command line.

## Scope every run

The configured scope is a pilot. For any other module, pass `--mutate`. **A `--mutate` on the command line replaces the configured list whole — negations included** — so rebuild them in the same comma-separated value:

```bash
yarn test:mutation \
  --mutate "src/modules/tracking/**/*.ts,!src/modules/tracking/**/*.schema.ts,!src/modules/tracking/**/*.gateway.ts,!src/**/*.d.ts" \
  > /tmp/mutation-tracking.log 2>&1
```

| Intent | `--mutate` value |
|--------|------------------|
| One module (**the default move**) | `src/modules/<context>/**/*.ts` + the three negations |
| One layer of a module | `src/modules/<context>/usecases/**/*.ts` + the negations |
| One file | `src/modules/<context>/entities/<concept>/<concept>.ts` |
| A line range in a file | `src/…/<file>.ts:40-62` (Stryker mutation range) |
| A frontend module | `src/frontend/modules/<context>/**/*.ts`, minus `*.schema.ts`, `*.gateway.ts`, `*.view.ts`, `*.viewModel.ts`, `*.composition.ts` (see § *What not to mutate*) |
| The pilot | no `--mutate` |

Glob values are one comma-separated argument: `--mutate a b` makes the CLI read `b` as a stray positional and reject the command.

Useful pass-through flags:

- `--testFiles "src/tests/units/modules/tracking/**/*.test.ts"` — run only the module's own tests: shows whether the module's tests kill its mutants independently of the acceptance suite, and runs faster.
- `--concurrency <n>` — the config says 4.
- `--incremental --incrementalFile reports/mutation/stryker-incremental.json` — a second run on the same scope retests only what moved; keep the file under the gitignored `reports/mutation/`.

**Never** mutate test files, builders or stubs: production never imports a double, and killing a stub's mutant asserts the double instead of the subject.

## Cost discipline

Measured on this repository (2026-12-02, laptop, concurrency 4): `src/modules/tracking/entities/qualityGate/**` → **51 mutants, 31 s**, about 36 tests per mutant with `perTest` coverage (the acceptance and route tests reach the entity too). A module is tens of files: expect minutes, not seconds. Scope to what you are working on; never run the whole `src/`.

Keep the output out of the context: redirect it to a log, then read only what is actionable.

```bash
tail -15 /tmp/mutation-tracking.log                  # the score table
grep -A4 "^\[Survived\]" /tmp/mutation-tracking.log  # each survivor: mutator, file:line, the diff
grep -c "^\[NoCoverage\]" /tmp/mutation-tracking.log # code no test reaches
```

The `clear-text` reporter lists every test that ran per mutant: a raw log is thousands of lines and none of them are actionable. Open `reports/mutation/insights.html` for a browsable view.

## Reading a survivor

Three verdicts, in the order to try them:

1. **Missing assertion** — the common case, and the point of the exercise. The test drives the line but never checks what it produced. Add the assertion; do not add a test.
   *Real example (the measured run above):* `if (input.grade !== null && !isGradeWithin(…))` → `if (true && !isGradeWithin(…))` survived in `qualityGate.ts:60`: no test pins what happens when the grade is `null`.
2. **Equivalent mutant** — the rewrite cannot change behavior (a regex `/^\/+/` → `/^\//` where the input never has two leading slashes). Nothing to fix. Do not chase 100%; say it is equivalent and move on.
3. **Dead code** — nothing observable depends on the line. Delete it (a `/refactoring` move, its own commit).

A user-facing string blanked by `StringLiteral` (`ready: 'prête'` → `""` in the same run) survives when no test reads the label: assert it where the presenter or the gateway exposes it, or accept it as copy no test should pin — decide, do not ignore.

A `[NoCoverage]` mutant is different: no test reaches that code at all. That is a coverage hole, not a weak assertion — `yarn coverage` is the better tool for it.

Fixes are written **test-first, Detroit school**: the survivor is the RED (write the assertion, watch it fail against the mutation's intent — for instance by reproducing the mutant by hand for a moment), then SUPER GREEN. Compose with `/tdd`. Test data from builders, doubles are stub classes.

## What not to mutate, and why

- **Schemas** (`*.schema.ts`) — declarative Zod; their mutants are equivalent or unreachable and dilute the score.
- **Gateway contracts and implementations** (`*.gateway.ts`) — the pilot excludes them: contracts carry no logic, and implementations are I/O adapters whose real behavior needs the real platform CLI or file system.
- **Frontend views, view models and composition roots** (`*.view.ts`, `*.viewModel.ts`, `*.composition.ts`, `main/*.main.ts`) — Humble Objects and wiring, covered by acceptance and `yarn build`, not by unit assertions on every literal (`frontend-testing-strategy.md`).
- **Tests, builders, stubs, `*.d.ts`** — not production code.

Widening the configured scope means editing `stryker.config.json` with an argument in a reviewed change, not passing a broader glob.

## It is not a gate

`thresholds.break` is `null`: nothing fails on a low score, and mutation testing runs in neither the pre-commit gate nor CI. It is a tool you point at the code you are working on — typically after `/refactoring-campaign` or before trusting a module's tests for a refactoring. Wiring a break threshold before a measured baseline exists only teaches people to widen the excludes; that decision belongs to the maintainer, with a number in hand.

## When a run will not start

- `Cannot find TestRunner plugin "vitest"` → `yarn install --frozen-lockfile`: `@stryker-mutator/vitest-runner` is a dev dependency.
- The initial test run fails → `yarn test:ci` must be green first; Stryker refuses a red baseline.
- A leftover `.stryker-tmp/` from an interrupted run → delete it (`cleanTempDir` only cleans after a run that finishes).
