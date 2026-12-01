# Plan: SPEC-241 — Decouple review execution and dashboard UI from a single AI vendor

> Spec: [docs/specs/241-provider-agnostic-ai-engine.md](../specs/241-provider-agnostic-ai-engine.md)

## Architectural Decisions & Scope Challenge (Anti-Overengineering)

### Why this design (YAGNI / KISS)

1. **Single shared-kernel AI provider catalog — no plugin loader or dynamic registry**:
   - SPEC-241 defines a closed set of 4 providers (`anthropic`, `openai`, `gemini`, `ollama`).
   - Place `aiProvider` in `src/modules/shared-kernel/entities/aiProvider/` (same pattern as `language`, `reviewVerdict`, `diffStats`) so `config/projectConfig.ts`, `cli-configuration`, `review-execution`, and `token-accounting` all share the same catalog without cross-module imports.
   - Avoid adding new npm dependencies (no OpenAI/Gemini SDKs). Health probes use native Node `spawn` / `process.env` / `fetch`.

2. **Strict backward compatibility for legacy `.claude/reviews/config.json` & tests**:
   - Existing configs specify `defaultModel: 'haiku' | 'sonnet' | 'opus'` and omit `provider` / `model`.
   - Extend `ProjectConfig` with optional `provider?: AiProviderId` and `model?: string` (so existing test object literals still compile), while `parseProjectConfig()` always normalizes `provider` (default `'anthropic'`) and `model` (falling back to `defaultModel`) and syncs `defaultModel` via `toLegacyClaudeModel()` for `SelectModelForReviewUseCase`.
   - Anthropic's valid model catalog accepts both current IDs (`sonnet-4`, `opus-4`, `haiku-4-5`) and legacy aliases (`sonnet`, `opus`, `haiku`) so zero manual migration is needed.
   - Keep `GET /api/claude/status` untouched so existing callers and `cliStatus.routes.test.ts` remain green; introduce provider-agnostic `GET /api/ai-engine/status`.

3. **Pragmatic `AiExecutionGateway` facade — zero risk to Claude execution**:
   - Define `AiExecutionGateway` in `src/modules/review-execution/entities/aiEngine/aiExecution.gateway.ts` and implement `RouterAiExecutionGateway` in `src/modules/review-execution/interface-adapters/gateways/aiEngine/aiExecution.router.gateway.ts`.
   - `anthropic` delegates directly to the existing `ClaudeReviewInvoker` (`invokeClaudeReview`) with zero behavioral change.
   - `openai`, `gemini`, and `ollama` probe availability via `AiEngineHealthGateway`: when credentials, CLI, or local endpoint are missing, return an explicit, actionable failure result (`Moteur IA indisponible pour <Provider>`) instead of invoking Claude silently; when an adapter runner is not yet installed for a non-Anthropic provider, return an explicit actionable runtime status message.

4. **Token accounting per provider with zero-cost Ollama**:
   - Extend `tokenUsageRecordSchema` with optional `provider?: AiProviderId` (backward-compatible with existing JSONL files) and infer provider from model name via `inferProviderFromModel()` for legacy records.
   - Update `computeCostUsd(model, tokens, provider?)` so `ollama` (or known Ollama catalog models) always computes `$0.00`, while unknown models still fall back to `FALLBACK_RATES` (preserving existing `modelPricing.test.ts` assertions).
   - Aggregate `byProvider` in `SummarizeTokenUsageUseCase` and expose `providers[]` in `TokenUsageSummaryPresenter` and `tokenUsage.js` alongside existing `models[]` and `jobTypes[]`.

5. **Dashboard Humble Objects & vendor-neutral copy**:
   - Add one small pure module `src/dashboard/modules/aiProviderCatalog.js` (+ its required mirror test `src/tests/units/dashboard/modules/aiProviderCatalog.test.ts` for `dashboardModulesCoverage.acceptance.test.ts`) so `settingsModal.js`, `healthPill.js`, and `index.html` share provider labels, model lists, default selection, and `Provider / model` formatting without extra HTTP roundtrips.
   - Keep `headerCapacityBadge.js` logic intact (already vendor-neutral; tests assert its exact copy) and scrub every hardcoded `"Claude"` string from `shellTranslations.js`, `i18n.js`, `monitoringTranslations.js`, `healthPill.js`, `settingsModal.js`, and `index.html` UI copy (preserving setup-wizard step ID `claude-login` which is out of scope).
   - Surface dynamic `<Provider> / <Model>` in the health popover, status footer (`#config-info`), monitoring view (`monitoringView.js`), and brief header (`prBrief.js`).

### Walking Skeleton (Vertical Slice 1)

`aiProvider` catalog entity (`src/modules/shared-kernel/entities/aiProvider/`) → `parseProjectConfig` + `UpdateProjectConfigUseCase` → `GET/PATCH /api/project-config` → acceptance test verifying backward-compatible default (`anthropic`), valid provider/model switching, and French rejection messages (`Fournisseur IA non supporté`, `Modèle IA invalide pour le fournisseur sélectionné`).

### Scenario-to-Layer Traceability

| SPEC-241 Scenario | Verified in Layers |
|---|---|
| `backward-compatible default` | `aiProvider.ts`, `projectConfig.ts`, `GET /api/project-config`, `settingsModal.js` |
| `switch provider in settings` | `aiProviderCatalog.js`, `settingsModal.js`, `UpdateProjectConfigUseCase`, `PATCH /api/project-config`, `index.html` footer |
| `local provider zero cost` | `modelPricing.ts`, `tokenUsageRecordOf.ts`, `SummarizeTokenUsageUseCase`, `TokenUsageSummaryPresenter`, `tokenUsage.js` |
| `invalid provider rejected` | `aiProvider.ts`, `projectConfig.ts`, `UpdateProjectConfigUseCase`, `PATCH /api/project-config`, `settingsModal.js` |
| `mismatched model rejected` | `aiProvider.ts`, `projectConfig.ts`, `UpdateProjectConfigUseCase`, `PATCH /api/project-config`, `settingsModal.js` |
| `provider health failure` | `aiEngineHealth.ts`, `CheckAiEngineHealthUseCase`, `RuntimeAiEngineHealthGateway`, `GET /api/ai-engine/status`, `healthPill.js` |
| `vendor-neutral dashboard copy` | `shellTranslations.js`, `i18n.js`, `monitoringTranslations.js`, `healthPill.js`, `liveReviews.js`, `settingsModal.js`, `tokenUsage.js`, `index.html` |

## Plan

```yaml
PLAN:
  scope: 241-provider-agnostic-ai-engine
  is_new_module: false

  ENTITIES:
    - name: AiProvider
      file: src/modules/shared-kernel/entities/aiProvider/aiProvider.ts
      schema: src/modules/shared-kernel/entities/aiProvider/aiProvider.schema.ts
      guard: src/modules/shared-kernel/entities/aiProvider/aiProvider.guard.ts
      test: src/tests/units/modules/shared-kernel/entities/aiProvider/aiProvider.test.ts
      factory: src/tests/factories/aiProvider.factory.ts
      notes: "Defines AI_PROVIDER_IDS ('anthropic' | 'openai' | 'gemini' | 'ollama'), catalog descriptors (displayName, defaultModel, isLocal, models including legacy Anthropic aliases), French validation messages ('Fournisseur IA non supporté', 'Modèle IA invalide pour le fournisseur sélectionné'), validateProviderAndModel(), formatActiveEngineLabel(), toLegacyClaudeModel(), and inferProviderFromModel()."

    - name: AiEngineHealth
      file: src/modules/cli-configuration/entities/aiEngineHealth/aiEngineHealth.ts
      gateway_contract: src/modules/cli-configuration/entities/aiEngineHealth/aiEngineHealth.gateway.ts
      test: src/tests/units/modules/cli-configuration/entities/aiEngineHealth/aiEngineHealth.test.ts
      notes: "Defines AiEngineProbeResult and AiEngineHealthStatus shapes plus pure status builder returning 'Connecté · <Provider>' when healthy or 'Moteur IA indisponible pour <Provider>' with actionable remediation when unavailable."

    - name: AiExecutionGatewayContract
      gateway_contract: src/modules/review-execution/entities/aiEngine/aiExecution.gateway.ts
      notes: "Provider-agnostic execution port (AiExecutionGateway, AiExecutionResult, AiExecutionConfig) decoupling review execution from ClaudeReviewInvoker."

    - name: ProjectConfig (extended)
      file: src/config/projectConfig.ts
      test: src/tests/units/config/projectConfig.test.ts
      factory: src/tests/factories/projectConfig.factory.ts
      notes: "Add optional provider?: AiProviderId and model?: string to ProjectConfig interface; parseProjectConfig() defaults omitted provider to 'anthropic', accepts legacy defaultModel-only configs, validates provider & model against catalog with exact French messages, and keeps defaultModel synchronized."

    - name: ModelPricing & TokenUsage (extended)
      file: src/modules/token-accounting/entities/modelPricing/modelPricing.ts
      schema: src/modules/token-accounting/entities/tokenUsage/tokenUsage.schema.ts
      helper: src/modules/token-accounting/entities/tokenUsage/tokenUsageRecordOf.ts
      test: src/tests/units/modules/token-accounting/entities/modelPricing/modelPricing.test.ts
      notes: "Add optional provider field to tokenUsageRecordSchema; add OpenAI/Gemini pricing rates and zero-cost ($0.00) calculation for Ollama in computeCostUsd() and tokenUsageRecordOf(); keep unknown-model fallback untouched."

  USECASES:
    - name: UpdateProjectConfigUseCase (extended)
      file: src/modules/cli-configuration/usecases/projectConfig/updateProjectConfig.usecase.ts
      test: src/tests/units/modules/cli-configuration/usecases/projectConfig/updateProjectConfig.usecase.test.ts
      type: command
      input: "{ path: string; patch: ProjectConfigPatch (extended with provider?: unknown, model?: unknown) }"
      output: "UpdateProjectConfigResult (rejects unsupported provider with 'Fournisseur IA non supporté' and mismatched/empty model with 'Modèle IA invalide pour le fournisseur sélectionné'; auto-defaults model when switching provider without explicit model)"

    - name: CheckAiEngineHealthUseCase
      file: src/modules/cli-configuration/usecases/aiEngineHealth/checkAiEngineHealth.usecase.ts
      test: src/tests/units/modules/cli-configuration/usecases/aiEngineHealth/checkAiEngineHealth.usecase.test.ts
      type: query
      input: "{ provider?: string; projectPath?: string }"
      output: "CheckAiEngineHealthResult ({ status: 'ok'; health: AiEngineHealthStatus } | { status: 'invalid'; reason: string })"

    - name: SummarizeTokenUsageUseCase (extended)
      file: src/modules/token-accounting/usecases/summarizeTokenUsage/summarizeTokenUsage.usecase.ts
      test: src/tests/units/usecases/tokenAccounting/summarizeTokenUsage.usecase.test.ts
      type: query
      input: "SummarizeInput ({ localPath: string; since?: string })"
      output: "TokenUsageSummary extended with byProvider: Record<string, { count: number; totalTokens: number; costUsd: number }>"

  GATEWAYS:
    - name: AiEngineHealthGateway
      contract: src/modules/cli-configuration/entities/aiEngineHealth/aiEngineHealth.gateway.ts
      implementation: src/modules/cli-configuration/interface-adapters/gateways/aiEngineHealth.runtime.gateway.ts
      stub: src/tests/stubs/aiEngineHealth.stub.ts
      test: src/tests/units/modules/cli-configuration/interface-adapters/gateways/aiEngineHealth.runtime.gateway.test.ts
      methods:
        - "probe(provider: AiProviderId): Promise<AiEngineProbeResult> — probes Claude CLI (--version) for anthropic, OPENAI_API_KEY for openai, GEMINI_API_KEY/GOOGLE_API_KEY for gemini, and GET {OLLAMA_HOST}/api/tags for ollama using injectable spawn/env/fetch"

    - name: AiExecutionGateway
      contract: src/modules/review-execution/entities/aiEngine/aiExecution.gateway.ts
      implementation: src/modules/review-execution/interface-adapters/gateways/aiEngine/aiExecution.router.gateway.ts
      stub: src/tests/stubs/aiExecution.stub.ts
      test: src/tests/units/modules/review-execution/interface-adapters/gateways/aiEngine/aiExecution.router.gateway.test.ts
      methods:
        - "execute(job, config, onProgress, signal): Promise<AiExecutionResult> — delegates 'anthropic' to ClaudeReviewInvoker; for 'openai'/'gemini'/'ollama' probes availability via AiEngineHealthGateway and either invokes optional provider runner or returns explicit actionable unavailable/not-installed message"

  CONTROLLERS:
    - name: projectConfigRoutes (extended)
      file: src/modules/cli-configuration/interface-adapters/controllers/http/projectConfig.routes.ts
      test: src/tests/units/modules/cli-configuration/interface-adapters/controllers/http/projectConfig.routes.test.ts
      dependencies:
        - updateProjectConfig (UpdateProjectConfigUseCase)
        - onSaved callback
      notes: "GET /api/project-config normalizes omitted provider to 'anthropic' and model to defaultModel, supports configs with provider+model without legacy defaultModel; PATCH /api/project-config extracts raw provider and model fields and delegates validation to UpdateProjectConfigUseCase."

    - name: aiEngineStatusRoutes
      file: src/modules/cli-configuration/interface-adapters/controllers/http/aiEngineStatus.routes.ts
      test: src/tests/units/modules/cli-configuration/interface-adapters/controllers/http/aiEngineStatus.routes.test.ts
      dependencies:
        - checkAiEngineHealth (CheckAiEngineHealthUseCase)
      notes: "GET /api/ai-engine/status?provider=&projectPath= returns 200 with AiEngineHealthStatus or 400 with French error when provider is unsupported. Existing GET /api/claude/status in cliStatus.routes.ts stays intact for backward compatibility."

  PRESENTERS:
    - name: TokenUsageSummaryPresenter (extended)
      file: src/modules/token-accounting/interface-adapters/presenters/tokenUsageSummary.presenter.ts
      test: src/tests/units/interface-adapters/presenters/tokenUsageSummary.presenter.test.ts
      input: "TokenUsageSummary (with byProvider)"
      output: "TokenUsageSummaryViewModel extended with providers: ProviderBreakdownItem[] ({ id, displayName, count, totalTokens, costUsd, costShare }) showing 'Local (Ollama)' with '$0.00' for local runs"

  VIEWS:
    - name: aiProviderCatalog
      file: src/dashboard/modules/aiProviderCatalog.js
      test: src/tests/units/dashboard/modules/aiProviderCatalog.test.ts
      notes: "Pure browser catalog mirroring the 4 providers, display names, model lists, default models, formatActiveEngineLabel(), and French client-side validation helpers."

    - name: settingsModal (extended)
      file: src/dashboard/modules/settingsModal.js
      test: src/tests/units/dashboard/modules/settingsModal.test.ts
      notes: "Adds provider and model selectors to Projet & Moteur IA form, exports renderModelOptionsForProvider(), validateProvider(), validateModelForProvider(), extracts provider/model in extractFormPayload(), preserves legacy defaultModel fallback."

    - name: healthPill (updated)
      file: src/dashboard/modules/healthPill.js
      test: src/tests/units/dashboard/modules/healthPill.test.ts
      notes: "Replaces 'Claude CLI' line with vendor-neutral 'Moteur IA' / 'AI Engine' (key 'aiEngine', accepting input.aiEngine ?? input.claude) displaying dynamic 'Connecté · <Provider>' or 'Moteur IA indisponible pour <Provider>' and active engine info."

    - name: tokenUsage (extended)
      file: src/dashboard/modules/tokenUsage.js
      test: src/tests/units/dashboard/modules/tokenUsage.test.ts
      notes: "Renders provider breakdown rows when viewModel.providers is present (showing provider displayName, token count, and $0.00 for Local (Ollama)); remains backward-compatible when providers is omitted."

    - name: monitoringView & prBrief (extended)
      file: src/dashboard/modules/monitoringView.js
      test: src/tests/units/dashboard/modules/monitoringView.test.ts
      notes: "Displays optional active engine label (<Provider> / <Model>) in monitoring server card and in prBrief.js (.brief-head) when provided."

    - name: translations (shellTranslations, i18n, monitoringTranslations)
      file: src/dashboard/modules/shellTranslations.js
      test: src/tests/units/dashboard/modules/liveReviews.test.ts
      notes: "Replaces all hardcoded 'Claude' UI strings in shellTranslations.js, i18n.js, and monitoringTranslations.js with vendor-neutral FR/EN wording ('Moteur IA', 'Workers IA', 'Budget IA', 'Économie & Budget IA', 'Sessions IA actives', 'par l'IA', 'Langue des prompts IA'). Update liveReviews.test.ts assertion from 'Claude vérifie les correctifs' to vendor-neutral text."

    - name: dashboardShell (index.html)
      file: src/dashboard/index.html
      notes: "Wires GET /api/ai-engine/status?projectPath=... in health check, dynamic remediation notice (removes hardcoded 'claude login' outside Anthropic remediation), live provider change listener updating model select in settings modal, dynamic '<Provider> / <Model>' in status footer (#config-info) immediately refreshed on save, and passes active engine label to monitoring and brief header."

  WIRING:
    routes:
      - "Register aiEngineStatusRoutes in src/main/routes.ts with CheckAiEngineHealthUseCase(RuntimeAiEngineHealthGateway, projectConfigGateway)"
      - "Keep existing cliStatusRoutes registered unchanged"
    dependencies:
      - "Instantiate RuntimeAiEngineHealthGateway in src/main/routes.ts"
      - "Wrap ClaudeReviewInvoker with RouterAiExecutionGateway in src/main/executeReviewWiring.ts (loading active project provider/model via loadProjectConfig, defaulting to anthropic)"

  IMPLEMENTATION_ORDER:
    1. "src/tests/acceptance/241-provider-agnostic-ai-engine.acceptance.test.ts — SDD outer loop (RED): covers all 7 SPEC-241 scenarios (legacy default, provider switch, local Ollama $0.00 cost, invalid provider rejection, mismatched model rejection, provider health failure, vendor-neutral dashboard copy scan)"
    2. "src/modules/shared-kernel/entities/aiProvider/{aiProvider.schema.ts,aiProvider.guard.ts,aiProvider.ts} + factory + unit test — Walking Skeleton step 1 (domain catalog & validation rules)"
    3. "src/config/projectConfig.ts + src/tests/factories/projectConfig.factory.ts + unit test — Walking Skeleton step 2 (backward-compatible provider/model parsing)"
    4. "src/modules/cli-configuration/usecases/projectConfig/updateProjectConfig.usecase.ts + unit test — Walking Skeleton step 3 (PATCH validation & provider/model merge)"
    5. "src/modules/cli-configuration/interface-adapters/controllers/http/projectConfig.routes.ts + unit test — Walking Skeleton step 4 (GET/PATCH HTTP adapter)"
    6. "src/modules/cli-configuration/entities/aiEngineHealth/{aiEngineHealth.ts,aiEngineHealth.gateway.ts} + stub + unit test — Engine health domain & port"
    7. "src/modules/cli-configuration/usecases/aiEngineHealth/checkAiEngineHealth.usecase.ts + unit test — Engine health use case"
    8. "src/modules/cli-configuration/interface-adapters/gateways/aiEngineHealth.runtime.gateway.ts + unit test — Concrete probe gateway (anthropic/openai/gemini/ollama)"
    9. "src/modules/cli-configuration/interface-adapters/controllers/http/aiEngineStatus.routes.ts + unit test — GET /api/ai-engine/status controller"
    10. "src/modules/review-execution/entities/aiEngine/aiExecution.gateway.ts + src/modules/review-execution/interface-adapters/gateways/aiEngine/aiExecution.router.gateway.ts + stub + unit test — Provider-agnostic review execution facade"
    11. "src/modules/token-accounting/entities/{tokenUsage/tokenUsage.schema.ts,tokenUsage/tokenUsageRecordOf.ts,modelPricing/modelPricing.ts} + unit tests — Optional provider field, multi-provider rates, Ollama $0.00 cost"
    12. "src/modules/token-accounting/usecases/summarizeTokenUsage/summarizeTokenUsage.usecase.ts + src/modules/token-accounting/interface-adapters/presenters/tokenUsageSummary.presenter.ts + unit tests — Provider breakdown aggregation & ViewModel"
    13. "src/dashboard/modules/aiProviderCatalog.js + unit test — Browser catalog (preserves dashboardModulesCoverage acceptance test)"
    14. "src/dashboard/modules/{shellTranslations.js,i18n.js,monitoringTranslations.js} + updated unit tests — Vendor-neutral FR/EN wording across all surfaces"
    15. "src/dashboard/modules/{settingsModal.js,healthPill.js,tokenUsage.js,monitoringView.js,prBrief.js} + unit tests — Dynamic provider/model UI, health popover, provider cost breakdown, active engine display"
    16. "src/dashboard/index.html — Wire /api/ai-engine/status, live provider→model switching, dynamic status footer, monitoring & brief engine labels"
    17. "src/main/executeReviewWiring.ts + src/main/routes.ts — Final composition root wiring (last step)"

  REFERENCE_FILES:
    - docs/specs/241-provider-agnostic-ai-engine.md — Authoritative spec with exact French messages and 7 scenarios
    - src/config/projectConfig.ts — Existing project config parser and backward-compatibility patterns
    - src/modules/cli-configuration/usecases/projectConfig/updateProjectConfig.usecase.ts — Existing PATCH validation & merge pattern
    - src/modules/cli-configuration/interface-adapters/controllers/http/projectConfig.routes.ts — GET/PATCH HTTP adapter
    - src/modules/cli-configuration/interface-adapters/controllers/http/cliStatus.routes.ts — Legacy Claude CLI status probe to preserve untouched
    - src/modules/token-accounting/entities/modelPricing/modelPricing.ts — Existing pricing table and fallback semantics
    - src/modules/token-accounting/usecases/summarizeTokenUsage/summarizeTokenUsage.usecase.ts — Existing monthly aggregation
    - src/modules/token-accounting/interface-adapters/presenters/tokenUsageSummary.presenter.ts — Existing summary ViewModel presenter
    - src/main/executeReviewWiring.ts — Composition point wrapping ClaudeReviewInvoker
    - src/main/routes.ts — Composition root for all HTTP routes and gateways
    - src/dashboard/modules/settingsModal.js — Humble object for project settings form
    - src/dashboard/modules/healthPill.js — Humble object for system health pill & popover
    - src/dashboard/modules/tokenUsage.js — Humble object for Economics & AI Budget tile
    - src/dashboard/modules/shellTranslations.js — Redesigned shell FR/EN copy (main location of hardcoded Claude strings)
    - src/dashboard/modules/i18n.js — Core dashboard FR/EN copy
    - src/dashboard/modules/monitoringTranslations.js — Monitoring view FR/EN copy
    - src/dashboard/index.html — Dashboard shell wiring (health check, settings modal, status footer)
    - src/tests/acceptance/dashboardModulesCoverage.acceptance.test.ts — Enforces 1:1 test file mirror for every module in src/dashboard/modules/
    - .oxlintrc.json — Enforces Clean Architecture layer import restrictions (entities ← usecases ← interface-adapters ← frameworks)

ACCEPTANCE_TEST:
  file: src/tests/acceptance/241-provider-agnostic-ai-engine.acceptance.test.ts
  note: "SDD outer loop — written first by implementer, RED during impl, GREEN at the end"
```
