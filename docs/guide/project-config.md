---
title: Project Configuration
---

# Project Configuration

Claude Review Automation uses a configuration file in each project to customize review behavior.

## Prerequisites

Before configuring a project, ensure:

### 1. CLI Authentication

#### For GitLab projects:
```bash
# Install glab
sudo apt install glab

# Authenticate
glab auth login
```

#### For GitHub projects:
```bash
# Install gh
sudo apt install gh

# Authenticate
gh auth login
```

### 2. Webhook Setup

#### GitLab Webhook:
1. Go to **Settings** → **Webhooks** in your GitLab project
2. Add webhook:
   - **URL**: `http://<your-server>:3847/webhooks/gitlab`
   - **Trigger**: Merge request events
3. Click **Add webhook**

#### GitHub Webhook:
1. Go to **Settings** → **Webhooks** in your GitHub repository
2. Add webhook:
   - **Payload URL**: `http://<your-server>:3847/webhooks/github`
   - **Content type**: `application/json`
   - **Events**: Pull requests
3. Click **Add webhook**

---

## Configuration File

Create a config file at `.claude/reviews/config.json` in your project:

```json
{
  "github": false,
  "gitlab": true,
  "provider": "anthropic",
  "model": "sonnet-4",
  "defaultModel": "sonnet",
  "reviewSkill": "review-front",
  "reviewFollowupSkill": "review-followup",
  "review": {
    "mode": "orchestrated",
    "roleTimeoutMinutes": 15
  },
  "reviewSlaHours": 24,
  "reviewSlaWarningPercent": 75,
  "dormantThresholdDays": 30,
  "maxDiffLines": 1200,
  "tribunal": {
    "personas": {
      "greffe": { "displayName": "Dave" },
      "contradiction": { "displayName": "Zaz" }
    }
  }
}
```

## Configuration Options

| Option | Type | Required | Description |
|--------|------|----------|-------------|
| `github` | boolean | Yes | Enable GitHub integration |
| `gitlab` | boolean | Yes | Enable GitLab integration |
| `provider` | string | No | AI provider (`anthropic`, `openai`, `gemini`, `ollama`; defaults to `anthropic`). Only `anthropic` runs reviews today |
| `model` | string | No | Model belonging to the selected provider catalog (e.g. `sonnet-4`, `gpt-5`, `gemini-2.5-pro`, `qwen2.5-coder:32b`) |
| `defaultModel` | string | Yes* | Legacy Claude model tier (`haiku`, `sonnet`, `opus`; optional when `model` is set) |
| `reviewSkill` | string | Yes | Name of the skill to use for initial code reviews |
| `reviewFollowupSkill` | string | Yes | Name of the skill to use for follow-up reviews |
| `review.mode` | string | No | `single` (default) or `orchestrated` (7-role Tribunal hearing) |
| `review.roleTimeoutMinutes` | number | No | Per-role session timeout in minutes (default `15`) |
| `reviewSlaHours` | number | No | Review SLA turnaround target in hours (`4`–`120`, default `24`) |
| `reviewSlaWarningPercent` | number | No | SLA amber warning threshold (`50`–`90`, default `75`) |
| `dormantThresholdDays` | number | No | Inactivity days before PRs move to the Dormant lane (`14`, `30`, `45`, or `60`; default `30`) |
| `maxDiffLines` | number | No | Optional diff size guard budget (positive integer) |
| `qualityThreshold` | string | No | Approval gate: worst grade (`A`–`E`) still approvable; also requires the `ready` verdict. Off when absent |
| `tribunal.personas` | object | No | Optional per-role display name/tagline overrides for the 3D Tribunal courtroom |

**Note**: Set either `github: true` or `gitlab: true`, not both.

---

## Skills Setup

Skills must be located in `.claude/skills/<skill-name>/SKILL.md` in your project.

### Directory Structure

```
your-project/
├── .claude/
│   ├── reviews/
│   │   └── config.json          # Review configuration
│   └── skills/
│       ├── review-front/        # Your review skill
│       │   └── SKILL.md
│       └── review-followup/     # Your follow-up skill
│           └── SKILL.md
```

### Skill File Format

Each skill must have a `SKILL.md` file with YAML frontmatter:

```markdown
---
name: review-front
description: Code review skill for frontend projects
---

# Your Skill Content

[Instructions for Claude...]
```

---

## Validation

When loading a project config, the dashboard validates:

1. Config file exists at `.claude/reviews/config.json`
2. Required fields are present (`github`, `gitlab`, `defaultModel`, `reviewSkill`, `reviewFollowupSkill`)
3. `reviewSkill` directory exists with `SKILL.md`
4. `reviewFollowupSkill` directory exists with `SKILL.md`

If validation fails, an error message is displayed with details.

---

## Examples

See the `/examples` directory for:

- `config.example.json` - Example configuration file
- `skills/review-example/` - Example review skill
- `skills/review-followup-example/` - Example follow-up skill
- `skills/TEMPLATE.md` - Skill template

---

## Loading in Dashboard

1. Open the Claude Review Dashboard at `http://localhost:3847`
2. Enter your project path (e.g., `/home/user/my-project`)
3. Click "Load" to load the configuration
4. The dashboard will:
   - Validate the config and skills
   - Display the active platform (GitHub CLI or GitLab CLI)
   - Show CLI authentication status
   - Apply the default model setting

The project path is saved in your browser's localStorage, so you don't need to re-enter it on page reload.
