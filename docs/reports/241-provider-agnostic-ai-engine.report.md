# Implementation Report — SPEC-241: Provider-agnostic AI engine

- **Spec**: [docs/specs/241-provider-agnostic-ai-engine.md](../specs/241-provider-agnostic-ai-engine.md)
- **Plan**: [docs/plans/241-provider-agnostic-ai-engine.plan.md](../plans/241-provider-agnostic-ai-engine.plan.md)
- **Acceptance Test**: `src/tests/acceptance/241-provider-agnostic-ai-engine.acceptance.test.ts`
- **Date**: 2026-11-30

## Summary

Decoupled ReviewFlow's project configuration, health probing, review execution routing, token accounting, and dashboard UI from a single AI vendor:

- **Shared Kernel (`src/modules/shared-kernel/entities/aiProvider/`)**:
  - Closed 4-provider catalog (`anthropic`, `openai`, `gemini`, `ollama`) with French validation errors (`Fournisseur IA non supporté`, `Modèle IA invalide pour le fournisseur sélectionné`), dynamic `<Provider> / <Model>` formatting, legacy Anthropic model alias compatibility, and provider inference from model IDs.
- **Project Config & Health Probing (`src/config/projectConfig.ts`, `src/modules/cli-configuration/`)**:
  - Backward-compatible optional `provider` (defaults to `anthropic`) and `model` across `parseProjectConfig`, `UpdateProjectConfigUseCase`, and `GET/PATCH /api/project-config`.
  - Added `CheckAiEngineHealthUseCase`, `RuntimeAiEngineHealthGateway` (Anthropic CLI, `OPENAI_API_KEY`, `GEMINI_API_KEY`/`GOOGLE_API_KEY`, Ollama `/api/tags`), and `GET /api/ai-engine/status` (preserving `/api/claude/status`).
- **Execution Facade & Multi-Provider Token Accounting**:
  - Added `AiExecutionGateway` + `RouterAiExecutionGateway` wired in `src/main/executeReviewWiring.ts`.
  - Extended `tokenUsageRecordSchema`, `modelPricing.ts` (zero-cost `$0.00` for `ollama` + OpenAI/Gemini rates), `SummarizeTokenUsageUseCase` (`byProvider`), and `TokenUsageSummaryPresenter` (`providers[]`).
- **Dashboard (`src/dashboard/`)**:
  - Added `aiProviderCatalog.js` (+ 1-to-1 unit test), dynamic provider→model selector in `settingsModal.js`, vendor-neutral copy across `i18n.js`, `shellTranslations.js`, `monitoringTranslations.js`, `healthPill.js`, `tokenUsage.js`, `monitoringView.js`, `prBrief.js`, and dynamic `<Provider> / <Model>` display in status footer, health popover, monitoring, and brief header.


## Verification

- `yarn format && yarn verify`: PASS (`tsc --noEmit`, `oxlint`, `oxfmt --check`, `vitest`: 639/639 test files, 5,467/5,467 tests).
