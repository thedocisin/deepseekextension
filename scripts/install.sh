#!/usr/bin/env bash
set -euo pipefail
CODE_BIN="/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code"
VSIX_PATH="$(ls -1t "$(cd "$(dirname "$0")/.." && pwd)"/deepseek-chat-agent-*.vsix | head -n 1)"
"$CODE_BIN" --install-extension "$VSIX_PATH" --force
echo "Installed: $VSIX_PATH"
