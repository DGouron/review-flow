# Reviewflow

[![CI](https://github.com/DGouron/review-flow/actions/workflows/ci.yml/badge.svg)](https://github.com/DGouron/review-flow/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/reviewflow.svg)](https://www.npmjs.com/package/reviewflow)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20-green.svg)](https://nodejs.org/)
[![Documentation](https://img.shields.io/badge/Docs-VitePress-646cff.svg)](https://dgouron.github.io/review-flow/)

**Assign a reviewer, get a verdict.** Reviewflow reviews your GitLab merge requests and GitHub pull requests with Claude Code, posts the threads and a report, and reviews again after every push.

<img src="https://dgouron.github.io/review-flow/media/review-pipeline.svg" alt="Review pipeline: PR assigned, queued, checked out in an isolated worktree, reviewed, given a verdict and posted. After a fix is pushed, the follow-up review rules it ready." width="100%">

## Quick start

```bash
npm install -g reviewflow
cd your-repository && reviewflow setup   # secrets, review skill, project config; on Linux also the daemon
reviewflow start                         # macOS, Windows, or Linux without systemd
```

`reviewflow init` stays available to write the server configuration only (no project files). Then wire the webhook:

1. Expose the server: `cloudflared tunnel --url http://localhost:3847` (or `ngrok http 3847`).
2. Add the webhook `https://<tunnel>/webhooks/github` (or `/webhooks/gitlab`) with the secret `setup` printed.
3. Tick **Pull requests** on GitHub, **Merge request events** on GitLab.
4. Trigger a review: add the `needs-review` label (GitHub), or assign yourself as reviewer (GitLab).

Dashboard on `http://localhost:3847/dashboard/`. Details: **[Quick Start guide](https://dgouron.github.io/review-flow/guide/quick-start)**.

## The dashboard

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="https://dgouron.github.io/review-flow/media/queue-poster.webp">
  <img src="https://dgouron.github.io/review-flow/media/queue.webp" alt="Review queue: keyboard triage, search, then the PR brief and the Ember assistant in the drawer" width="100%">
</picture>

<table>
  <tr>
    <td width="50%">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcset="https://dgouron.github.io/review-flow/media/tribunal-poster.webp">
        <img src="https://dgouron.github.io/review-flow/media/tribunal.webp" alt="Courtroom: an orchestrated review replayed in 3D, from the lots' audit to the arbiter's verdict" width="100%">
      </picture>
      <br><sub><b>Courtroom</b> · seven roles audit, contradict and rule</sub>
    </td>
    <td width="50%">
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcset="https://dgouron.github.io/review-flow/media/stats-poster.webp">
        <img src="https://dgouron.github.io/review-flow/media/stats.webp" alt="Project statistics: KPIs, weekly activity, grade distribution and grade trend per developer" width="100%">
      </picture>
      <br><sub><b>Stats</b> · activity, grades and bugs caught per project</sub>
    </td>
  </tr>
</table>

## Verdicts, not scores

<img src="https://dgouron.github.io/review-flow/media/verdict-rules.svg" alt="Findings are ruled; each dimension takes its worst retained finding; the overall grade is the worst dimension; the verdict is changes when a blocking or important finding is retained." width="100%">

Each finding is ruled, each dimension is graded `A`–`E`, and the review ends `ready` or `changes`. A `qualityThreshold` can block approval. [Try the rules](https://dgouron.github.io/review-flow/guide/review-skills#how-a-verdict-is-computed).

## What you get

| | |
|--|--|
| **Multi-agent reviews** | Your own audit agents, or a 7-role orchestrated hearing |
| **Follow-ups** | Each push re-reads the threads, resolves the fixed ones, grades again |
| **Command center** | Keyboard triage for 100+ PRs, review SLA, dormant parking, PR brief, Ember |
| **Blameless team view** | Bottlenecks, recurring defects, knowledge silos; no individual scorecards |
| **GitLab and GitHub** | Reviewer assigned, review requested or `needs-review` label |
| **No API key** | `claude`, `glab` and `gh` sign in with OAuth |
| **AI engine** | Reviews run on Anthropic (Claude Code). OpenAI, Google Gemini and local Ollama can be selected and health-checked per project, but cannot run reviews yet |

## Docs

[Quick start](https://dgouron.github.io/review-flow/guide/quick-start) · [Dashboard](https://dgouron.github.io/review-flow/guide/dashboard) · [Review skills](https://dgouron.github.io/review-flow/guide/review-skills) · [Configuration](https://dgouron.github.io/review-flow/reference/config) · [CLI](https://dgouron.github.io/review-flow/reference/cli) · [MCP tools](https://dgouron.github.io/review-flow/reference/mcp-tools) · [HTTP API](https://dgouron.github.io/review-flow/reference/api) · [Architecture](https://dgouron.github.io/review-flow/architecture/) · [Deployment](https://dgouron.github.io/review-flow/deployment/)

Contributing: [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE) — Damien Gouron
