# Frontend dev harness: frontend config, builders and the Robert persona

## Status: implemented

## Context

The dashboard migrates to a Clean Architecture TypeScript + Vite frontend in `src/frontend/` (master plan: `docs/plans/244-frontend-clean-architecture-migration.plan.md`). The agents doing that work only know the backend conventions. The practivizio `platform` app already encodes a frontend Clean Architecture as rules and skills, and a shared senior-dev persona ("Dave") gives every review, refactoring, implementation and debug agent the same voice. The product owner wants those conventions imported as a frontend config, adapted to vanilla TypeScript and to this repository, with builders replacing factories for test data and the persona renamed Robert, after Robert C. Martin.

## Rules

### Frontend config

- the frontend conventions apply when working in `src/frontend/**` and in the frontend tests; the backend rules stay unchanged
- the frontend config is a nested `src/frontend/CLAUDE.md` plus frontend rules in `.claude/rules/`, scoped to the frontend paths
- imported content is in English and names nothing from Practicio (products, bounded contexts, people, vendors, `practicio-*` skills)
- React-specific content is replaced by the target of the master plan: presenters, view models, `*.view.ts` Humble Objects returning HTML strings, `*.controller.ts` with `data-action` event delegation, composition roots in `src/frontend/main/`
- when an imported rule conflicts with a ReviewFlow rule, the ReviewFlow rule wins, except for test data
- a `frontend-architecture` skill is the frontend counterpart of `clean-architecture`; it describes the foundation by role and points to `src/frontend/shared/foundation/` for the exact API

### Test data

- test data is built with builders extending `EntityBuilder` (`src/tests/builders/entityBuilder.ts`), never with new factories
- a builder lives in `src/tests/builders/<subject>.builder.ts`, is named `<Subject>Builder`, has valid defaults, one `withX()` per variation returning itself, a deep-copying `build()`, and no I/O, randomness or clock
- `CLAUDE.md` and `.claude/rules/coding-standards.md` say builders instead of factories and mention that lot 256 converts the existing factories

### Robert persona

- a `robert` skill defines the senior-dev persona: who he is, how he thinks, speaks and refuses, and where he looks for the why (git history, `docs/specs`, `docs/plans`, `docs/reports`, `docs/architecture`, GitHub issues)
- the reviewer, planner, implementer, debug, pair-programming and tdd agents load Robert
- the Antigravity and Gemini CLI mirrors stay consistent with the Claude Code harness

### Master plan

- the master plan records the builders decision, the dev harness decision, and lots 255 and 256

## Scenarios

- frontend rules: {agent edits `src/frontend/modules/reviewQueue/usecases/loadQueue.usecase.ts`} → frontend coding and testing rules loaded + backend rules unchanged
- backend untouched: {agent edits `src/modules/tracking/usecases/parkPullRequest.usecase.ts`} → no frontend rule loaded
- no Practicio leak: {search `practicio`, `Asana`, `Tolgee`, `Antoine`, `Dave` in `.claude/` and `src/frontend/CLAUDE.md`} → 0 match
- React replaced: {read the frontend architecture skill} → views described as `(viewModel) => html` + 0 mention of hooks, components or React Query as target patterns
- builders: {read `CLAUDE.md` testing section} → builders in `src/tests/builders/` + lot 256 mentioned for existing factories
- persona: {reviewer agent starts a review} → loads the `robert` skill + speaks as Robert
- mirrors: {list Antigravity and Gemini skill mirrors} → `robert` and `frontend-architecture` present
- master plan: {read the decisions table} → rows for builders and dev harness + lots 255 and 256 listed
