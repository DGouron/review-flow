# Reviewflow

[![CI](https://github.com/DGouron/review-flow/actions/workflows/ci.yml/badge.svg)](https://github.com/DGouron/review-flow/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20-green.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-blue.svg)](https://www.typescriptlang.org/)
[![Documentation](https://img.shields.io/badge/Docs-VitePress-646cff.svg)](https://dgouron.github.io/review-flow/)

Automated AI code reviews with a provider-agnostic AI engine (**Anthropic**, **OpenAI**, **Google Gemini**, or local **Ollama**). Assign a reviewer on your merge request or pull request — Reviewflow orchestrates specialized audit agents, visualizes live hearings in an interactive 3D Tribunal courtroom, tracks review SLA and dormant PR hygiene, and follows up automatically when you push fixes.

Works with **GitLab** and **GitHub** out of the box.

---

## How It Works

```
Developer pushes code
       │
       ▼
GitLab/GitHub webhook ──► Review server receives event
                                    │
                                    ▼
                          Queue deduplicates & schedules
                                    │
                                    ▼
                          Pre-built worktree ensured
                          (~/.reviewflow/worktrees/...)
                                    │
                                    ▼
                          Claude Code dispatched in --bg mode
                                    │
                          ┌─────────┼─────────┐
                          ▼         ▼         ▼
                     Agent 1   Agent 2   Agent N
                   (Archi)    (Tests)   (Quality)
                          │         │         │
                          └─────────┼─────────┘
                                    ▼
                          MCP server reports progress
                                    │
                                    ▼
                          Dashboard shows live status
                                    │
                                    ▼
                          Review posted on MR/PR
                                    │
                                    ▼
                          Dev pushes fixes ──► Auto follow-up
                                              (same worktree, fast-forwarded)
```

---

## Key Features

### Multi-Agent Reviews

Each review runs a configurable set of specialized audit agents — Clean Architecture, SOLID, Testing, DDD, Code Quality, and more. Define your own agents per project to match your team's standards.

```json
{
  "agents": [
    { "name": "clean-architecture", "displayName": "Clean Archi" },
    { "name": "security", "displayName": "Security" },
    { "name": "testing", "displayName": "Testing" }
  ]
}
```

### MCP Integration

A built-in [Model Context Protocol](https://modelcontextprotocol.io/) server gives Claude structured tools to report progress, manage review phases, and queue actions on discussion threads — replacing fragile text-marker parsing with typed tool calls.

| MCP Tool | Purpose |
|----------|---------|
| `get_workflow` | Read current review state and agent list |
| `start_agent` / `complete_agent` | Track per-agent progress |
| `set_phase` | Advance review phases |
| `get_threads` | Fetch MR/PR discussion threads |
| `add_action` | Queue thread actions (resolve, reply, comment) |
| `record_verdict` | Rule the findings and get the verdict, `A`–`E` grades and stats marker |
| `record_insight` | Store a recurring finding in Ember's per-project memory |

### Smart Queue

Powered by [p-queue](https://github.com/sindresorhus/p-queue) with:

- **Concurrency control** — limit parallel reviews (default: 2)
- **Deduplication** — prevents duplicate reviews within a configurable time window
- **Graceful cancellation** — abort running reviews via dashboard or API
- **Memory guard** — auto-kills if RSS exceeds 4 GB
- **Retry on failure** — failed jobs clear deduplication so they can be re-triggered immediately

### Provider-Agnostic AI Engine

Choose the best AI engine per repository without vendor lock-in:

- **Supported providers**: `anthropic` (`sonnet-4`, `opus-4`, `haiku-4-5`), `openai` (`gpt-5`, `gpt-5-mini`, `o3`), `gemini` (`gemini-2.5-pro`, `gemini-2.5-flash`), and `ollama` (`qwen2.5-coder:32b`, `deepseek-coder-v2:16b`, `llama3.3:70b`).
- **Zero-cost local reviews**: Ollama runs record token usage under `Local (Ollama)` with `$0.00` estimated spend.
- **Dynamic health probing**: `/api/ai-engine/status` probes the active project's configured provider and surfaces actionable remediation when credentials or local endpoints are missing.

### High-Density Command Center Dashboard

A real-time dashboard built to scale to 100+ pull requests per project across 5 views (**Reviews**, **Courtroom / Tribunal**, **Team**, **Worktrees**, **Monitoring**):

- **High-density triage table**: 5-column queue (`Compact` 18 rows/page, `Comfort` 11 rows/page), instant search (`/`), author dropdown, SLA breach pill, sort selector, floating bulk-action bar, and keyboard navigation (`j`, `k`, `x`, `Enter`, `/`, `Escape`).
- **On-demand right drawer**: closed by default for full-width scanning; opens on demand with the 5-section structured **PR Brief** (`? Explain`) and **Ember** conversational assistant.
- **Configurable Review SLA & Dormant PR Hygiene**: per-project turnaround SLA (`4–120h`, warning `50–90%`), per-project dormant inactivity thresholds (`14/30/45/60` days), local **Parking** (with auto-wake on new activity and Undo), and explicit opt-in polite platform closing (never deletes remote branches).
- **Accessibility & i18n**: instant `FR / EN` language toggle and `a/A` text-size scaling (`100% / 115% / 130%`) with zero horizontal overflow.

### Live 3D Tribunal Courtroom

When a project runs in orchestrated review mode (`review.mode: "orchestrated"`), watch all 7 specialized `ReviewRole` personas (`greffe`, `lot:bugs`, `lot:architecture`, `lot:lisibilite`, `lot:tests`, `contradiction`, `arbitre`) deliberate live on a target pull request:

- **Zero-dependency 3D wireframe stage**: custom offline neon line-art character bust medallions (configurable per project, e.g. `Dave` and `Zaz`) framed by counter-rotating 3D gyroscopic rings on a 2D Canvas, with curved 3D `SendMessage` particle arcs and automatic nameplate collision avoidance.
- **Zero-occlusion voice dock & 2-tab side panel**: dedicated below-stage `Now speaking` / `À la parole` dock bar, `Court Transcript` timeline, `Agent Dossier` inspector, 4-phase replay stepper (`Play/Pause`, `1×/2×`, `Replay`), plus an accessible `2D Schematic` fallback and `prefers-reduced-motion` pause.
- **Secret-safe transcripts**: defense-in-depth redaction strips tokens, Bearer headers, PEM keys, env secrets, and raw tool stdout before any statement reaches the browser.

### Actionable, Blameless Team Intelligence

The **Team** view replaces individual `/10` scorecards and gamified developer nicknames with collective, blameless workflow diagnostics strictly scoped per project (1 repository = 1 project):

- **Flow & Bottlenecks** (default tab): rolling 30-day 3-phase cycle-time breakdown vs project SLA (`Bottleneck #1`), recurring blocking defect patterns with one-click preventive actions (confirmation modal for repo checklists/rules/workshops or 600-line budget quick-apply), bus-factor-1 knowledge silos with co-reviewer pairing, 7-day review-load overload flags, dormant hygiene callout, and one-click Markdown action plan export.
- **Support & Load**: alphabetical contributor cards showing active domains, 7-day load, clickable queue counters (`to fix`, `to approve`, `over SLA`, `dormant`), and a factual support tip.

### Follow-Up Reviews

When a developer pushes fixes after a review, Claude automatically:

1. Re-reads the discussion threads
2. Checks if blocking issues are resolved
3. Resolves threads on GitLab/GitHub
4. Posts a follow-up summary with the updated verdict and grade

This creates an iterative review loop, not just a one-shot check.

### Multi-Platform Support

| Feature | GitLab | GitHub |
|---------|--------|--------|
| Webhook trigger | Reviewer assigned | Review requested or `needs-review` label |
| Thread actions | Resolve, reply, comment | Resolve, reply, comment |
| Auto-followup | On MR push | On PR push |
| Authentication | `glab` CLI (OAuth) | `gh` CLI (OAuth) |

No API tokens needed — both platforms use secure CLI-based OAuth.

### Customizable Review Skills

Review behavior is defined by [Claude Code skills](https://docs.anthropic.com/en/docs/claude-code/skills) — Markdown files in your project that tell Claude what to audit and how. Templates included for frontend, backend, and API reviews in English and French.

---

## Under the Hood

For contributors and curious operators — what actually happens between the webhook and the posted review.

### Background sessions, not foreground spawn

Earlier versions of Reviewflow invoked `claude -p` and streamed JSON in the foreground. The server now dispatches each review as a **detached background session** with `claude --bg`. The Fastify process returns the session ID immediately and observes completion asynchronously.

Completion is detected via **three independent signals in first-wins semantics**:

1. **MCP `set_phase('completed')`** — Claude's skill calls the MCP server when the review finishes
2. **`claude agents --json` polling** — every 30s, looks for `completed` / `failed` / `stopped`
3. **15-minute hard timeout** — backstop if the other two miss

Whichever fires first wins; the other two are cancelled. The review report is then read from `<worktree>/.claude/reviews/report-<mrNumber>.md` and the session is cleaned with `claude stop` + `claude rm`.

### Isolated git worktrees

Each MR runs in its own pre-built git worktree at `~/.reviewflow/worktrees/<platform>-<slug>-<mrNumber>`. This:

- **Isolates concurrent reviews** so they cannot step on each other's index
- **Keeps your main checkout untouched** — `git checkout` inside Claude no longer pollutes your working branch
- **Speeds up followups** — the worktree is fetched + reset to the new HEAD, never recreated from scratch
- **Self-cleans** — `removeWorktree` runs on merge/close, plus a daily sweep reclaims worktrees of MRs closed >24h ago or with `mtime` >7 days

Full state machine: [Worktree Lifecycle](https://dgouron.github.io/review-flow/architecture/worktree-lifecycle).

### Supervisor health

The Claude agents supervisor (long-running daemon that hosts background sessions) is probed every 60 seconds. If it dies, a detached spawn brings it back under a PID-validated file lock at `~/.reviewflow/supervisor.lock`. The `/health` endpoint surfaces the live state and reports `status: degraded` when the supervisor is down — Reviewflow keeps booting, but reviews will fail fast.

### Token budget cap

Every session's token usage is parsed from the Claude transcript and persisted. A configurable monthly budget caps further dispatch and broadcasts a budget panel update over WebSocket whenever a session completes. The hourly billing audit calls `claude /usage` and pauses dispatch if it detects unexpected API-pool usage (the OAuth subscription is the only billing path that should be active).

---

## Quick Start

### 1. Install

```bash
npm install -g reviewflow
```

### 2. Initialize

```bash
reviewflow init
```

The interactive wizard will:
- Configure server port and usernames
- Generate webhook secrets
- Scan your filesystem for git repositories
- Set up MCP server integration with Claude Code

For non-interactive setup: `reviewflow init --yes`

### 3. Start

```bash
reviewflow start
# Dashboard at http://localhost:3847
```

Then [configure a webhook](https://dgouron.github.io/review-flow/guide/quick-start) on your GitLab/GitHub project pointing to your server.

### Validate your setup

```bash
reviewflow validate
```

For detailed setup, see the **[Quick Start Guide](https://dgouron.github.io/review-flow/guide/quick-start)**.

---

## CLI Reference

| Command | Description |
|---------|-------------|
| `reviewflow init` | Interactive setup wizard |
| `reviewflow start` | Start the review server |
| `reviewflow stop` | Stop the running daemon |
| `reviewflow status` | Show server status |
| `reviewflow logs` | Show daemon logs |
| `reviewflow validate` | Validate configuration |

| Init Flag | Description |
|-----------|-------------|
| `-y, --yes` | Accept all defaults (non-interactive) |
| `--skip-mcp` | Skip MCP server configuration |
| `--show-secrets` | Display full webhook secrets |
| `--scan-path <path>` | Custom scan path (repeatable) |

---

## Documentation

| Topic | Link |
|-------|------|
| Quick Start | [guide/quick-start](https://dgouron.github.io/review-flow/guide/quick-start) |
| Dashboard Guide | [guide/dashboard](https://dgouron.github.io/review-flow/guide/dashboard) |
| Configuration Reference | [reference/config](https://dgouron.github.io/review-flow/reference/config) |
| Project Configuration | [guide/project-config](https://dgouron.github.io/review-flow/guide/project-config) |
| Review Skills Guide | [guide/review-skills](https://dgouron.github.io/review-flow/guide/review-skills) |
| MCP Tools Reference | [reference/mcp-tools](https://dgouron.github.io/review-flow/reference/mcp-tools) |
| Architecture | [architecture](https://dgouron.github.io/review-flow/architecture/) |
| Worktree Lifecycle | [architecture/worktree-lifecycle](https://dgouron.github.io/review-flow/architecture/worktree-lifecycle) |
| Deployment | [deployment](https://dgouron.github.io/review-flow/deployment/) |
| Troubleshooting | [guide/troubleshooting](https://dgouron.github.io/review-flow/guide/troubleshooting) |

---

## API

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/dashboard/` | GET | Web dashboard |
| `/health` | GET | Health check |
| `/status` | GET | Queue status |
| `/webhooks/gitlab` | POST | GitLab webhook receiver |
| `/webhooks/github` | POST | GitHub webhook receiver |
| `/api/reviews` | GET | List reviews |
| `/api/reviews/cancel/:jobId` | POST | Cancel a running review |
| `/api/ai-engine/status?provider=&projectPath=` | GET | Provider-agnostic AI engine health check |
| `/api/team-intelligence?path=` | GET | Blameless team intelligence (cycle time, defect patterns, silos, review load) |
| `/api/team-intelligence/pairings` | PUT | Toggle co-reviewer pairing on a bus-factor-1 scope |
| `/api/team-intelligence/actions/apply` | POST | Apply a confirmed preventive snippet or max-diff-lines budget |
| `/api/tribunal?path=` | GET | List orchestrated Tribunal hearings and resolved 7-role personas for a project |
| `/api/tribunal/:jobId` | GET | Live or replayable 3D Tribunal hearing snapshot with redacted transcript |
| `/api/mr-tracking/park` | POST | Locally park dormant pull requests (with undo) |
| `/api/mr-tracking/unpark` | POST | Restore parked pull requests to the active queue |
| `/api/mr-tracking/close` | POST | Explicitly close selected dormant PRs on GitHub/GitLab with a polite comment |
| `/api/stats/recalculate` | POST | Recalculate stats with optional diff backfill |
| `/api/version/check` | GET | Check for updates |
| `/api/version/update` | POST | Trigger self-update |
| `/ws` | WS | Real-time progress updates |

---

## Development

```bash
npm run dev          # Dev server with hot reload
npm test             # Tests in watch mode
npm run test:ci      # Tests (CI mode)
npm run typecheck    # TypeScript validation
npm run lint         # Oxlint linting
npm run verify       # All checks (typecheck + lint + format + test)
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

---

## License

[MIT](LICENSE) — Damien Gouron
