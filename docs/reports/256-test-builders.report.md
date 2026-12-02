# Test builders — report

Spec: `docs/specs/256-test-builders.md`. Plan: `docs/plans/256-test-builders.plan.md`.

## Result

- 48 of the 50 factories in `src/tests/factories/` are converted to builders and deleted. 49 builder files (71 `<Subject>Builder` classes) now live in `src/tests/builders/`, all extending `EntityBuilder` from SPEC-244.
- About 1,770 call sites in 235 test files are migrated. About 1,745 were rewritten by a throwaway AST codemod (kept outside the repository). About 25 were migrated by hand: spread overrides in local helpers, `ReturnType<typeof XFactory.create>` types, conditional overrides and the worktree health presets.
- No production file changed. No file under `src/tests/units/dashboard/**` or `src/tests/**/frontend/**` changed.
- Tests: **5672 before, 5672 after**. Test files: 679 before, 681 after, because the old `src/tests/units/factories/factories.test.ts` was split into one test file per builder under `src/tests/units/builders/`.
- `yarn verify` is green.

## Factories kept

| Factory | Why | Non-dashboard call sites |
|---------|-----|--------------------------|
| `teamIntelligence.factory.ts` | `src/tests/units/dashboard/modules/{teamIntelligence,teamTab,teamView}.test.ts` import it. Lot 254 deletes it. | none, so no builder was created (it would have no caller) |
| `tribunalHearing.factory.ts` | `src/tests/units/dashboard/modules/tribunal{CanvasRenderer,Courtroom,View,Geometry}.test.ts` import it. Lot 254 deletes it. | migrated to `TribunalHearingSnapshotBuilder` / `TribunalProjectOverviewBuilder` |

## Mapping

| Factory | Builder(s) |
|---------|-----------|
| agentPreset | `AgentPresetBuilder` |
| aiProvider | `AiProviderDescriptorBuilder` |
| budgetConfig | `BudgetConfigBuilder` |
| changedFiles | `ChangedFileBuilder` (`list([...])` becomes an array of builds) |
| claudeSession | `ClaudeSessionBuilder` |
| config (`createTestConfig`) | `ConfigBuilder` |
| developerInsight (`create`, `createValid`) | `DeveloperInsightBuilder` |
| diffStats | `DiffStatsBuilder` |
| emberMemory | `EmberMemoryBuilder`, `EmberMemoryTurnBuilder` |
| emberMessage | `EmberMessageBuilder` |
| githubApiResponse | `GitHubPullRequestResponseBuilder`, `GitHubPullRequestOverviewResponseBuilder`, `GitHubReviewThreadsResponseBuilder` (in `gitHubApiResponse.builder.ts`) |
| gitHubEvent | `GitHubPullRequestEventBuilder` (`withReviewRequestedFrom`, `withDraftPullRequest`, `withClosedPullRequest`, `withMergedPullRequest`, `withLabel`, `withSynchronizeAction`) |
| gitlabApiResponse | `GitLabDiscussionsResponseBuilder`, `GitLabVersionsResponseBuilder`, `GitLabMergeRequestResponseBuilder` (in `gitLabApiResponse.builder.ts`) |
| gitLabEvent | `GitLabMergeRequestEventBuilder` (`withReviewerAdded`, `withDraftMergeRequest`, `withClosedMergeRequest`, `withMergedMergeRequest`, `withApprovedAction`, `withUpdateAction`), `GitLabPushEventBuilder` |
| hookRangesSnapshot | `HookRangesSnapshotBuilder` (+ `GITHUB_HOOK_RANGES_SAMPLE`) |
| jobRecord | `JobRecordBuilder` |
| lastSweepSummary | `LastSweepSummaryBuilder` |
| monitoring | `ServerRuntimeBuilder`, `ProcessRecordBuilder`, `ReviewSessionBuilder` |
| packageVersion | `VersionCheckResultBuilder`, `NpmRegistryResponseBuilder` |
| pendingReviewRequest | `PendingReviewRequestBuilder` (`github()` becomes `withGitHubPullRequest()`) |
| persistedInsightsData | `PersistedDeveloperMetricsBuilder`, `PersistedInsightsDataBuilder` |
| pidFileContent (`createPidFileContent`) | `PidFileContentBuilder` |
| projectConcurrencyCap | `ProjectConcurrencyCapBuilder` |
| projectConfig | `ProjectConfigBuilder` (`withoutReviewSkill`, `withoutReviewFocus`) |
| projectContext | `ProjectContextBuilder` |
| projectStats | `ReviewStatsBuilder`, `ProjectStatsBuilder` (`withReviews(reviews)` becomes `withAggregatedReviews(reviews)`) |
| projectStatsApiResponse | `ProjectStatsApiResponseBuilder` |
| recentReviewFile | `RecentReviewFileBuilder` |
| repositoryConfig | `RepositoryConfigBuilder` |
| reviewBrief | `ReviewBriefModelOutputBuilder`, `ReviewBriefBuilder` |
| reviewContext | `ReviewContextBuilder` (`createInProgress` becomes `withAgentsRunning`), `ReviewContextThreadBuilder` |
| reviewEvent | `ReviewEventBuilder` |
| reviewJob | `ReviewJobBuilder` (`createGitHub` becomes `withGitHubPullRequest()`, `createFollowup` becomes `withJobType('followup')`) |
| reviewRequestOverview | `ReviewRequestOverviewBuilder` |
| roleSessionJob | `RoleSessionJobBuilder` |
| roleSessionJobFile | `RoleSessionJobFileBuilder` |
| routingPolicy | `RoutingPolicyBuilder` |
| sessionCompletion | `SessionCompletionBuilder` |
| setupInput | `SetupInputBuilder` (`withText`, `withConfirm`, `withChoice`, `withMultiSelect`) |
| setupState | `SetupStateBuilder` |
| stepOutcome | `StepOutcomeBuilder` |
| teamInsight (`create`, `createValid`) | `TeamInsightBuilder` |
| tokenUsage | `TokenUsageBuilder`, `TokenUsageRecordBuilder` |
| trackedMr | `TrackedMrBuilder`, `MrTrackingDataBuilder` |
| transportContext (`valid`) | `TransportContextBuilder` |
| tribunalHearing | `TribunalHearingSnapshotBuilder`, `TribunalProjectOverviewBuilder` (factory kept, see above) |
| webhookEvent | `WebhookMergeRequestEventBuilder`, `WebhookPullRequestEventBuilder` (their defaults differ from `gitLabEvent`/`gitHubEvent`, so they stay separate) |
| wizardStreamEvent | `WizardStepStartedEventBuilder`, `WizardStepCompletedEventBuilder`, `WizardAwaitingInputEventBuilder`, `WizardWarningEventBuilder`, `WizardResumeEventBuilder`, `WizardDoneEventBuilder` |
| worktreeHealth | `WorktreeHealthBuilder` (`withStaleReason`, `withOrphanGitLock`, `withUnresolvedConflict`, `withDetectedAt`) |

## Decisions taken without the product owner (most conservative option)

1. **Clock-free defaults.** `ReviewStatsFactory.create()` used `review-${Date.now()}` as its default id, and `ReviewContextFactory.createInProgress` used `new Date().toISOString()` as `progress.updatedAt`. The builder rule forbids reading the clock, so they now use fixed values (`review-1`, `2026-02-02T10:05:00.000Z`). Every test still passes, and none depended on those values.
2. **Unused factories converted.** Eight factories had no call site (agentPreset, aiProvider, budgetConfig, emberMessage, projectConcurrencyCap, sessionCompletion, setupInput, stepOutcome). They are still converted because the demand says "every factory". Their builders expose one `withX()` per field.
3. **Unused presets dropped.** Factory methods that no test called are not carried over: `ReviewJobFactory.createQueued/createRunning/createCompleted`, `ReviewContextFactory.createWithProgress/createCompleted`, `GitLabEventFactory.createWithAssignee`, `PersistedDeveloperMetricsFactory.withRecentReviews`, `WizardStreamEventFactory.instructions`, `createTestRepository` (inlined in the `ConfigBuilder` defaults).
4. **`withX()` only for variations in use.** A builder gets a `withX()` for each override key some test actually passes, not for every field.
5. **Spread overrides in local helpers.** Seven local helpers forward an arbitrary `Partial<T>` (`seedMr(overrides)`, `reviewAt(id, daysAgo, overrides)` and similar). They now build the defaults with the builder, then spread the overrides: `{ ...new TrackedMrBuilder().withId('mr-1').build(), ...overrides }`. The data is identical and the helpers keep their signatures.
6. **Deliberately invalid payloads.** Four guard and schema tests pass values the type forbids (`title: 'unknown'`, `trend: 'invalid'`, `strengths: ['invalid']`). They spread a valid build and override the bad field, so the builders stay strictly typed.
7. **No helper extracted.** No factory did I/O or other work that is not test data, so nothing moved to `src/tests/helpers/`.
8. **`CONTRIBUTING.md`.** One line pointed contributors to `src/tests/factories/`. It now points to `src/tests/builders/`. `CLAUDE.md` and `.claude/` still mention factories; another lot updates them, as agreed.

## Worth knowing

- `src/frontend/tsconfig.tests.json` (SPEC-244) includes `../tests/builders/**/*.ts`, so every backend builder is also type-checked under the frontend config. Builders import only types from `src/modules/**` and pass that check. If a later builder pulls in a Node-only value import, narrow that include to `entityBuilder.ts` + `frontend/**`.
- `src/tests/helpers/entityBuilder.ts` is an older copy of `EntityBuilder` (a shallow copy of the defaults, and its JSDoc mentions `src/tests/factories/`). Only its own test, `src/tests/units/helpers/entityBuilder.test.ts`, imports it. It was left out of scope and can be deleted in a separate change.

## Verification

```
yarn verify
 Test Files  681 passed (681)
      Tests  5672 passed (5672)
Done
```
