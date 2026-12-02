# Build test data with builders instead of factories

## Status: implemented

## Context

The product owner decided that test data is built with **builders**, not factories. SPEC-244 introduced the base class `src/tests/builders/entityBuilder.ts` (`EntityBuilder<Props, Entity>`, `Mutable<T>`) and the first frontend builders. The backend test suite still relies on 50 factories in `src/tests/factories/*.factory.ts` (`XFactory.create(overrides)`, `createX(overrides)`), used by about 240 test files. This lot converts every factory to a builder with the exact same default data, migrates every call site and deletes the converted factories. Production code does not change.

## Rules

### Builder contract

- one `<Subject>Builder` per entity, DTO, value object or payload, in `src/tests/builders/<subject>.builder.ts`
- a builder extends `EntityBuilder<Props, Entity>`
- `new XBuilder().build()` alone returns the exact default data the replaced factory returned
- one `withX()` per variation used by a test, returning `this`; an incoming object or array is copied, never stored by reference
- a named variation replaces a factory preset (`createGitHub()` → `withGitHubPullRequest()`, `createDraftMr()` → `withDraftMergeRequest()`)
- `withoutX()` replaces an override that set a field to `undefined`
- `build()` returns a deep copy: two builds never share a mutable reference
- a builder does no I/O, reads no clock and draws no random value

### Migration

- every call site of a converted factory uses the builder; no test changes meaning (same data, same assertions)
- a converted factory file is deleted in the same commit as its call-site migration
- a factory that hides logic which is not test data moves that logic to `src/tests/helpers/`
- files under `src/tests/units/dashboard/**` and `src/tests/**/frontend/**` are not touched (other lots delete them)
- `teamIntelligence.factory.ts` and `tribunalHearing.factory.ts` stay while a file under `src/tests/units/dashboard/` imports them; their other call sites use builders
- no production file changes; `CLAUDE.md`, `.claude/` and `docs/feature-tracker.md` are not edited

### Quality gate

- `yarn verify` passes after every batch
- the number of tests after the lot equals the number before it

## Scenarios

- default data: {`new TrackedMrBuilder().build()`} → same object as former `TrackedMrFactory.create()`
- override: {`TrackedMrFactory.create({ id: 'mr-7', state: 'approved' })`} → `new TrackedMrBuilder().withId('mr-7').withState('approved').build()`
- preset: {`ReviewJobFactory.createGitHub({ jobType: 'followup' })`} → `new ReviewJobBuilder().withGitHubPullRequest().withJobType('followup').build()`
- undefined override: {`ReviewStatsFactory.create({ assignedBy: undefined })`} → `new ReviewStatsBuilder().withoutAssignedBy().build()`
- list: {`ChangedFilesFactory.list([{ path: 'a.ts' }])`} → `[new ChangedFileBuilder().withPath('a.ts').build()]`
- isolation: {two `build()` calls on the same builder, first result mutated} → second result unchanged
- clock-free: {`ReviewStatsFactory.create()` used `review-${Date.now()}` as id} → builder default id is a fixed value
- dashboard exception: {`src/tests/units/dashboard/modules/tribunalView.test.ts` imports `TribunalHearingFactory`} → factory kept + every other call site uses `TribunalHearingSnapshotBuilder` / `TribunalProjectOverviewBuilder`
- count: {test count before = N} → test count after = N + `yarn verify` green

## Out of Scope

- legacy dashboard tests (`src/tests/units/dashboard/**`) and frontend tests (`src/tests/**/frontend/**`)
- rewriting tests beyond the call-site migration (assertions, structure, names)
- updating the conventions text in `CLAUDE.md` / `.claude/` (another lot)

## Glossary

| Term | Definition |
|------|------------|
| factory | Former test data helper: `XFactory.create(overrides)` or `createX(overrides)` returning an object built from defaults plus a partial override |
| builder | Fluent test data class extending `EntityBuilder`, with valid defaults, one `withX()` per variation and a deep-copying `build()` |
| preset | A factory method returning a named variation (`createDraftMr`, `createGitHub`), replaced by a named `withX()` |
