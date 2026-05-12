#!/usr/bin/env bash
set -euo pipefail

EXT_ID="local.deepseek-chat-agent"
EXT_DIR="$HOME/.vscode/extensions"
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
PKG_JSON="$ROOT_DIR/package.json"
CODE_BIN="/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code"

if [[ ! -f "$PKG_JSON" ]]; then
  echo "FAIL: package.json not found at $PKG_JSON"
  exit 1
fi

EXPECTED_VERSION=$(node -e "console.log(require(process.argv[1]).version)" "$PKG_JSON")
EXPECTED_FULL_ID="${EXT_ID}@${EXPECTED_VERSION}"

if [[ ! -x "$CODE_BIN" ]]; then
  echo "FAIL: VS Code CLI not found at: $CODE_BIN"
  exit 1
fi

echo "Checking installed extension list..."
INSTALLED=$("$CODE_BIN" --list-extensions --show-versions | grep -E "^${EXT_ID}@" || true)
if [[ -z "$INSTALLED" ]]; then
  echo "FAIL: ${EXT_ID} is not installed"
  exit 1
fi

COUNT_INSTALLED=$(printf "%s\n" "$INSTALLED" | sed '/^$/d' | wc -l | tr -d ' ')
if [[ "$COUNT_INSTALLED" -ne 1 ]]; then
  echo "FAIL: expected exactly 1 installed ${EXT_ID}, found ${COUNT_INSTALLED}"
  printf "%s\n" "$INSTALLED"
  exit 1
fi

if ! printf "%s\n" "$INSTALLED" | grep -Fxq "$EXPECTED_FULL_ID"; then
  echo "FAIL: installed version mismatch"
  echo "Expected: $EXPECTED_FULL_ID"
  echo "Actual:   $INSTALLED"
  exit 1
fi

echo "Checking extension directories..."
shopt -s nullglob
DIR_MATCHES=("$EXT_DIR"/${EXT_ID}-*)
shopt -u nullglob
if [[ ${#DIR_MATCHES[@]} -gt 1 ]]; then
  echo "FAIL: multiple extension directories found:"
  printf ' - %s\n' "${DIR_MATCHES[@]}"
  exit 1
fi

LOG_ROOT="$HOME/Library/Application Support/Code/logs"
if [[ ! -d "$LOG_ROOT" ]]; then
  echo "WARN: log root not found; skipping log verification"
  echo "PASS: install/version checks succeeded"
  exit 0
fi

LATEST_SESSION_DIR=$(ls -1 "$LOG_ROOT" 2>/dev/null | sort | tail -n 1 || true)
if [[ -z "$LATEST_SESSION_DIR" ]]; then
  echo "WARN: no VS Code log sessions found; skipping log verification"
  echo "PASS: install/version checks succeeded"
  exit 0
fi

SESSION_PATH="$LOG_ROOT/$LATEST_SESSION_DIR"
LOG_FILES_TMP="$(mktemp)"
find "$SESSION_PATH" -type f \( -name "*.log" -o -name "*.txt" -o -name "*.json" \) 2>/dev/null > "$LOG_FILES_TMP"
if [[ ! -s "$LOG_FILES_TMP" ]]; then
  rm -f "$LOG_FILES_TMP"
  echo "WARN: no log files in latest session; skipping log verification"
  echo "PASS: install/version checks succeeded"
  exit 0
fi

HIT=$(xargs grep -n -E "(Tool \"run_in_terminal\" is already registered|Tool \"run_in_terminal\" already has an implementation|Failed to register tool 'run_in_terminal')" < "$LOG_FILES_TMP" 2>/dev/null || true)
rm -f "$LOG_FILES_TMP"
if [[ -n "$HIT" ]]; then
  echo "FAIL: duplicate tool registration error detected in latest VS Code logs"
  printf "%s\n" "$HIT"
  exit 1
fi

echo "PASS: ${EXPECTED_FULL_ID} installed cleanly, no duplicate run_in_terminal registration found in latest logs"
