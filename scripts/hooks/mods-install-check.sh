#!/usr/bin/env bash
set -uo pipefail

# Names the reviewflow-mods mods this session lacks, with the commands to install them.
# Used as SessionStart hook. Never blocks: any failure exits 0 with no output.

HOOK_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="${CLAUDE_PROJECT_DIR:-$(cd "$HOOK_DIR/../.." && pwd)}"
MARKETPLACE_FILE="$PROJECT_DIR/.claude/mods/.claude-plugin/marketplace.json"

[[ -f "$MARKETPLACE_FILE" ]] || exit 0
command -v claude > /dev/null 2>&1 || exit 0
command -v python3 > /dev/null 2>&1 || exit 0

INSTALLED=$(claude plugin list --json 2> /dev/null) || exit 0
MARKETPLACES=$(claude plugin marketplace list --json 2> /dev/null) || exit 0
GIT_COMMON_DIR=$(git -C "$PROJECT_DIR" rev-parse --path-format=absolute --git-common-dir 2> /dev/null) || exit 0
MAIN_CHECKOUT="$(dirname "$GIT_COMMON_DIR")"

python3 - "$MARKETPLACE_FILE" "$INSTALLED" "$MARKETPLACES" "$MAIN_CHECKOUT" << 'PYTHON' || exit 0
import json
import os
import sys

marketplace_file, installed_json, marketplaces_json, main_checkout = sys.argv[1:5]
MARKETPLACE = "reviewflow-mods"

with open(marketplace_file, encoding="utf-8") as handle:
    mods = [plugin["name"] for plugin in json.load(handle)["plugins"]]
installed = {plugin.get("id"): plugin for plugin in json.loads(installed_json)}
known = next((entry for entry in json.loads(marketplaces_json) if entry.get("name") == MARKETPLACE), None)

absent = [mod for mod in mods if f"{mod}@{MARKETPLACE}" not in installed]
disabled = [mod for mod in mods if installed.get(f"{mod}@{MARKETPLACE}", {}).get("enabled") is False]
if not absent and not disabled:
    sys.exit(0)


def shipped_by(marketplace_path):
    try:
        with open(os.path.join(marketplace_path, ".claude-plugin", "marketplace.json"), encoding="utf-8") as handle:
            return [plugin["name"] for plugin in json.load(handle)["plugins"]]
    except (OSError, ValueError, KeyError):
        return []


steps = []
if known is None:
    steps.append(f"claude plugin marketplace add {main_checkout}/.claude/mods")
elif known.get("source") == "directory" and not all(mod in shipped_by(known.get("path", "")) for mod in absent):
    checkout = os.path.dirname(os.path.dirname(known.get("path", "")))
    steps.append(f"git -C {checkout} pull --ff-only origin master")
if absent:
    steps.append(f'for mod in {" ".join(absent)}; do claude plugin install "$mod@{MARKETPLACE}" --scope user; done')
steps.extend(f"claude plugin enable {mod}@{MARKETPLACE}" for mod in disabled)

missing = ", ".join(absent + disabled)
print(json.dumps({
    "systemMessage": f"ReviewFlow harness mods missing: {missing}.",
    "hookSpecificOutput": {
        "hookEventName": "SessionStart",
        "additionalContext": "\n".join([
            f"The ReviewFlow harness mods {missing} ({MARKETPLACE}) are not installed or not enabled for this person.",
            "Before starting on the first request, offer to install them and wait for the answer.",
            "Give these commands, in this order, for the person to run with the ! prefix, then /reload-plugins:",
            *[f"! {step}" for step in steps],
            "See .claude/mods/README.md. If the person declines, drop it for the rest of the session.",
        ]),
    },
}))
PYTHON

exit 0
