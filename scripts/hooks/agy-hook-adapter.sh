#!/usr/bin/env bash
set -euo pipefail

HOOK_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TARGET_NAME="${1:-}"

if [[ -z "$TARGET_NAME" || "$TARGET_NAME" != "$(basename "$TARGET_NAME")" ]]; then
  printf '{"decision":"allow"}\n'
  exit 0
fi

TARGET_HOOK="$HOOK_DIR/$TARGET_NAME"
if [[ ! -x "$TARGET_HOOK" ]]; then
  printf '{"decision":"allow"}\n'
  exit 0
fi

exec python3 -c '
import json
import os
import subprocess
import sys

hook_dir, target_hook, target_name = sys.argv[1], sys.argv[2], sys.argv[3]
raw_stdin = sys.stdin.read().strip()

try:
    payload = json.loads(raw_stdin) if raw_stdin else {}
except json.JSONDecodeError:
    payload = {}

if not isinstance(payload, dict):
    payload = {}

workspace_paths = payload.get("workspacePaths")
first_workspace = (
    workspace_paths[0]
    if isinstance(workspace_paths, list) and workspace_paths and isinstance(workspace_paths[0], str)
    else ""
)
cwd = payload.get("cwd") if isinstance(payload.get("cwd"), str) else ""
default_project_dir = os.path.abspath(os.path.join(hook_dir, "..", ".."))
project_dir = os.environ.get("CLAUDE_PROJECT_DIR") or first_workspace or cwd or default_project_dir

env = os.environ.copy()
env["CLAUDE_PROJECT_DIR"] = project_dir

event_name = payload.get("hookEventName") or (
    "SessionStart" if target_name == "session-context.sh" else "PreToolUse"
)

if event_name == "SessionStart":
    result = subprocess.run(
        [target_hook],
        input=raw_stdin,
        text=True,
        capture_output=True,
        env=env,
    )
    stdout = result.stdout.strip()
    if result.returncode == 0 and stdout:
        try:
            parsed = json.loads(stdout)
        except json.JSONDecodeError:
            parsed = {}
        context = parsed.get("additionalContext", "")
        if isinstance(context, str) and context:
            print(
                json.dumps(
                    {
                        "injectSteps": [
                            {"systemMessage": {"systemMessage": context}}
                        ]
                    }
                )
            )
            sys.exit(0)
    print("{}")
    sys.exit(0)

tool_call = payload.get("toolCall") if isinstance(payload.get("toolCall"), dict) else {}
args = tool_call.get("args") if isinstance(tool_call.get("args"), dict) else {}

def first_string(mapping, keys):
    for key in keys:
        value = mapping.get(key)
        if isinstance(value, str) and value:
            return value
    return ""

prompt_parts = [
    value
    for value in (
        first_string(args, ("TypeName", "typeName")),
        first_string(args, ("Role", "role")),
        first_string(args, ("Prompt", "prompt")),
    )
    if value
]

claude_payload = {
    "cwd": cwd or project_dir,
    "tool_input": {
        "file_path": first_string(args, ("Path", "file_path", "TargetFile", "path")),
        "content": first_string(args, ("Content", "content")),
        "new_string": first_string(args, ("Replacement", "new_string")),
        "command": first_string(args, ("CommandLine", "command")),
        "prompt": " ".join(prompt_parts),
    },
}

result = subprocess.run(
    [target_hook],
    input=json.dumps(claude_payload),
    text=True,
    capture_output=True,
    env=env,
)

if result.returncode == 0:
    print(json.dumps({"decision": "allow"}))
else:
    reason = result.stderr.strip() or result.stdout.strip() or f"Blocked by {target_name}"
    print(json.dumps({"decision": "deny", "reason": reason}))
' "$HOOK_DIR" "$TARGET_HOOK" "$TARGET_NAME"
