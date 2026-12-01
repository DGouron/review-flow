# Decouple review execution and dashboard UI from a single AI vendor

## Status: implemented

## Context

ReviewFlow currently hardcodes a single AI provider name across its dashboard labels, health status, worker indicators, budget view, and project settings. Teams increasingly want to choose the best model per repository—combining cloud providers (Anthropic, OpenAI, Google Gemini) or privacy-first local models (Ollama)—without being locked into one vendor. This spec establishes a provider-agnostic AI engine configuration per project and removes hardcoded single-vendor branding from the user interface.

## Rules

### Provider-agnostic UI wording

- dashboard labels, navigation hints, worker popovers, system health indicators, budget sheets, monitoring sections, and status footers use vendor-neutral terminology (`Moteur IA`, `Workers IA`, `Budget IA`, `Sessions IA actives`, `par l'IA`) instead of naming a single vendor
- wherever the active engine is surfaced (health popover, status footer, monitoring, brief header), ReviewFlow displays the active project's configured provider and model dynamically (for example `Anthropic / sonnet-4`, `OpenAI / gpt-5`, `Google Gemini / gemini-2.5-pro`, or `Local (Ollama) / qwen2.5-coder:32b`)

### Per-project provider and model selection

- each project configuration specifies an AI `provider` (`anthropic`, `openai`, `gemini`, `ollama`) and a `model` belonging to that provider's catalog
- switching `provider` in `Settings → Projet & Moteur IA` updates the available `model` options immediately and selects that provider's default model
- existing projects that omit `provider` remain valid and default to `anthropic` so upgrades are backward-compatible with zero manual migration
- selecting an unsupported provider is rejected with the French error message: `Fournisseur IA non supporté`
- selecting a model that does not belong to the chosen provider (or an empty model identifier) is rejected with the French error message: `Modèle IA invalide pour le fournisseur sélectionné`

### Engine health check and cost breakdown

- the system health check probes connectivity/authentication for the active project's configured provider (CLI or API credentials, or local endpoint reachability for Ollama) and reports its status as `Connecté · <Provider>` or an explicit French failure reason (`Moteur IA indisponible pour <Provider>`)
- the `Économie & Budget IA` sheet aggregates monthly token usage and estimated spend per provider/usage tier; local Ollama runs record tokens with `$0.00` estimated cost

## Scenarios

- backward-compatible default: {legacy project config with model only and no `provider` field} → loads validly with provider `anthropic`
- switch provider in settings: {user switches project provider from `anthropic` to `gemini`} → model dropdown updates to Gemini models, default `gemini-2.5-pro` selected, footer updates to `Google Gemini / gemini-2.5-pro`
- local provider zero cost: {project configured with `ollama` and `qwen2.5-coder:32b`, review completes using 50k tokens} → recorded under `Local (Ollama)` with `$0.00` spend
- invalid provider rejected: {config submission with provider `unknown-vendor`} → rejected with `Fournisseur IA non supporté`
- mismatched model rejected: {config submission with provider `openai` and model `gemini-2.5-pro`} → rejected with `Modèle IA invalide pour le fournisseur sélectionné`
- provider health failure: {project uses `openai`, credentials missing} → health popover shows `Moteur IA indisponible pour OpenAI`
- vendor-neutral dashboard copy: {user opens `Reviews`, `Équipe`, `Monitoring`, `Workers IA`, `Budget IA`, and `Settings`} → zero hardcoded single-vendor brand names appear outside dynamic provider values

## Out of Scope

- multi-provider ensemble voting on a single pull request (1 provider per project for this iteration)
- automatic fallback routing from one vendor to another on rate limit
- custom fine-tuned model hosting or billing APIs beyond local token cost estimation

## Glossary

| Term | Definition |
|------|------------|
| AI provider | The underlying model vendor or local runtime executing reviews (`anthropic`, `openai`, `gemini`, `ollama`) |
| AI engine | Vendor-neutral term for the configured provider and model running automated reviews and briefs |
| local provider | A self-hosted inference runtime (such as Ollama) executing models on the user's machine at zero API cost |
