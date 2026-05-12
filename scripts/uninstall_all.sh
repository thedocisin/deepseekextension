#!/usr/bin/env bash
set -euo pipefail

EXT_DIR="${HOME}/.vscode/extensions"
PATTERN='local.deepseek-chat-agent-*'

if [ ! -d "$EXT_DIR" ]; then
  echo "VS Code extensions directory not found: $EXT_DIR"
  exit 0
fi

found=0
while IFS= read -r -d '' dir; do
  found=1
  rm -rf "$dir"
  echo "Removed: $dir"
done < <(find "$EXT_DIR" -maxdepth 1 -type d -name "$PATTERN" -print0)

if [ "$found" -eq 0 ]; then
  echo "No installed versions found for pattern: $PATTERN"
fi
