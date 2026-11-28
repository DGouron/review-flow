#!/usr/bin/env bash
set -euo pipefail

# Tests for the Antigravity hook adapter (scripts/hooks/agy-hook-adapter.sh).
# Run: bash scripts/hooks/tests/test-agy-hooks.sh

HOOK_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PROJECT_DIR="$(cd "$HOOK_DIR/../.." && pwd)"
ADAPTER="$HOOK_DIR/agy-hook-adapter.sh"
PASSED=0
FAILED=0
TOTAL=0

green() { printf "\033[32m%s\033[0m\n" "$1"; }
red()   { printf "\033[31m%s\033[0m\n" "$1"; }
bold()  { printf "\033[1m%s\033[0m\n" "$1"; }

assert_decision() {
  local test_name="$1"
  local expected_decision="$2"
  local json_output="$3"
  TOTAL=$((TOTAL + 1))

  local actual_decision
  actual_decision=$(printf '%s' "$json_output" | python3 -c "import json,sys; print(json.load(sys.stdin).get('decision',''))" 2>/dev/null || echo "INVALID_JSON")

  if [[ "$actual_decision" == "$expected_decision" ]]; then
    green "  PASS: $test_name (decision=$actual_decision)"
    PASSED=$((PASSED + 1))
  else
    red "  FAIL: $test_name (expected decision=$expected_decision, got $actual_decision | raw: $json_output)"
    FAILED=$((FAILED + 1))
  fi
}

assert_reason_contains() {
  local test_name="$1"
  local pattern="$2"
  local json_output="$3"
  TOTAL=$((TOTAL + 1))

  local reason
  reason=$(printf '%s' "$json_output" | python3 -c "import json,sys; print(json.load(sys.stdin).get('reason',''))" 2>/dev/null || echo "")

  if echo "$reason" | grep -q "$pattern"; then
    green "  PASS: $test_name (reason contains '$pattern')"
    PASSED=$((PASSED + 1))
  else
    red "  FAIL: $test_name (reason missing '$pattern' | actual: $reason)"
    FAILED=$((FAILED + 1))
  fi
}

agy_pre_tool_payload() {
  python3 -c "
import json, sys
tool_name = sys.argv[1]
args = json.loads(sys.argv[2])
cwd = sys.argv[3]
print(json.dumps({
  'hookEventName': 'PreToolUse',
  'cwd': cwd,
  'workspacePaths': [cwd],
  'toolCall': {
    'id': 'toolu_test',
    'name': tool_name,
    'args': args
  }
}))
" "$1" "$2" "$3"
}

# ─────────────────────────────────────────────────────────────
bold "=== agy-hook-adapter.sh: no-barrel-exports.sh ==="

OUT=$(agy_pre_tool_payload "write_file" '{"Path":"/project/src/entities/index.ts","Content":"export * from \"./foo.js\";"}' "$PROJECT_DIR" | "$ADAPTER" no-barrel-exports.sh 2>/dev/null || true)
assert_decision "blocks write_file on index.ts" "deny" "$OUT"
assert_reason_contains "mentions barrel exports" "Barrel exports" "$OUT"

OUT=$(agy_pre_tool_payload "edit_file" '{"Path":"/project/src/entities/review.ts","Replacement":"export const x = 1;"}' "$PROJECT_DIR" | "$ADAPTER" no-barrel-exports.sh 2>/dev/null || true)
assert_decision "allows edit_file on normal .ts file" "allow" "$OUT"

# ─────────────────────────────────────────────────────────────
bold "=== agy-hook-adapter.sh: Clean Architecture hooks ==="

OUT=$(agy_pre_tool_payload "write_file" '{"Path":"/project/src/entities/foo/foo.ts","Content":"import { Bar } from \"@/frameworks/queue/bar.js\";"}' "$PROJECT_DIR" | "$ADAPTER" enforce-dependency-rule.sh 2>/dev/null || true)
assert_decision "blocks entity importing frameworks" "deny" "$OUT"
assert_reason_contains "mentions Dependency Rule" "Dependency Rule" "$OUT"

OUT=$(agy_pre_tool_payload "edit_file" '{"Path":"/project/src/entities/foo/foo.gateway.ts","Replacement":"export class FooGateway {}"}' "$PROJECT_DIR" | "$ADAPTER" enforce-gateway-port-purity.sh 2>/dev/null || true)
assert_decision "blocks plain class in entity gateway" "deny" "$OUT"

OUT=$(agy_pre_tool_payload "write_file" '{"Path":"/project/src/interface-adapters/presenters/jobStatus.presenter.ts","Content":"export function presentJob() { return {}; }"}' "$PROJECT_DIR" | "$ADAPTER" enforce-presenter-class.sh 2>/dev/null || true)
assert_decision "blocks function export in presenter" "deny" "$OUT"

OUT=$(agy_pre_tool_payload "write_file" '{"Path":"/project/src/interface-adapters/presenters/jobStatus.presenter.ts","Content":"export class JobStatusPresenter { present() { return {}; } }"}' "$PROJECT_DIR" | "$ADAPTER" enforce-presenter-class.sh 2>/dev/null || true)
assert_decision "allows Presenter class" "allow" "$OUT"

# ─────────────────────────────────────────────────────────────
bold "=== agy-hook-adapter.sh: git guards ==="

TEMP_REPO=$(mktemp -d)
(
  cd "$TEMP_REPO"
  git init -q
  git checkout -q -b master
)

OUT=$(agy_pre_tool_payload "run_command" '{"CommandLine":"git commit -m \"feat: test\""}' "$TEMP_REPO" | "$ADAPTER" protect-main-branch.sh 2>/dev/null || true)
assert_decision "blocks git commit on master" "deny" "$OUT"
assert_reason_contains "mentions master" "master" "$OUT"

(
  cd "$TEMP_REPO"
  git checkout -q -b feat/test
)

OUT=$(agy_pre_tool_payload "run_command" '{"CommandLine":"git commit -m \"feat: test\""}' "$TEMP_REPO" | "$ADAPTER" protect-main-branch.sh 2>/dev/null || true)
assert_decision "allows git commit on feature branch" "allow" "$OUT"

rm -rf "$TEMP_REPO"

OUT=$(agy_pre_tool_payload "run_command" '{"CommandLine":"git push --force origin feat/test"}' "$PROJECT_DIR" | "$ADAPTER" protect-main-push.sh 2>/dev/null || true)
assert_decision "blocks force push" "deny" "$OUT"

OUT=$(agy_pre_tool_payload "run_command" '{"CommandLine":"git push origin feat/test"}' "$PROJECT_DIR" | "$ADAPTER" protect-main-push.sh 2>/dev/null || true)
assert_decision "allows normal feature push" "allow" "$OUT"

# ─────────────────────────────────────────────────────────────
bold "=== agy-hook-adapter.sh: require-spec.sh ==="

OUT=$(agy_pre_tool_payload "invoke_subagent" '{"TypeName":"feature-implementer","Role":"Implementer","Prompt":"implement login without spec"}' "$PROJECT_DIR" | "$ADAPTER" require-spec.sh 2>/dev/null || true)
assert_decision "blocks feature-implementer without spec" "deny" "$OUT"
assert_reason_contains "suggests /product-manager" "product-manager" "$OUT"

OUT=$(agy_pre_tool_payload "invoke_subagent" '{"TypeName":"feature-planner","Role":"Planner","Prompt":"plan docs/specs/44-zod-guard-gitlab-webhook.md"}' "$PROJECT_DIR" | "$ADAPTER" require-spec.sh 2>/dev/null || true)
assert_decision "allows feature-planner with existing spec" "allow" "$OUT"

OUT=$(agy_pre_tool_payload "invoke_subagent" '{"TypeName":"reviewer","Role":"Code Reviewer","Prompt":"review branch"}' "$PROJECT_DIR" | "$ADAPTER" require-spec.sh 2>/dev/null || true)
assert_decision "allows non-feature subagent" "allow" "$OUT"

# ─────────────────────────────────────────────────────────────
bold "=== agy-hook-adapter.sh: session-context.sh ==="

OUT=$(printf '{"hookEventName":"SessionStart","cwd":"%s","workspacePaths":["%s"]}' "$PROJECT_DIR" "$PROJECT_DIR" | "$ADAPTER" session-context.sh 2>/dev/null || true)
TOTAL=$((TOTAL + 1))
if printf '%s' "$OUT" | python3 -c "import json,sys; d=json.load(sys.stdin); msg=d['injectSteps'][0]['systemMessage']['systemMessage']; assert 'Feature tracker:' in msg" 2>/dev/null; then
  green "  PASS: SessionStart returns injectSteps with feature tracker context"
  PASSED=$((PASSED + 1))
else
  red "  FAIL: SessionStart invalid injectSteps (got: $OUT)"
  FAILED=$((FAILED + 1))
fi

# ─────────────────────────────────────────────────────────────
echo ""
bold "=== RESULTS ==="
echo "Total: $TOTAL | Passed: $PASSED | Failed: $FAILED"

if [[ "$FAILED" -gt 0 ]]; then
  red "SOME TESTS FAILED"
  exit 1
else
  green "ALL TESTS PASSED"
  exit 0
fi
