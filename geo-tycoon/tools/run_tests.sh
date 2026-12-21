#!/usr/bin/env bash
set -euo pipefail
PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
GODOT_BIN="${GODOT_BIN:-/home/mwaji/.local/bin/godot}"

export XDG_DATA_HOME="$PROJECT_DIR/.godot-xdg/data"
export XDG_CONFIG_HOME="$PROJECT_DIR/.godot-xdg/config"
export XDG_CACHE_HOME="$PROJECT_DIR/.godot-xdg/cache"
mkdir -p "$XDG_DATA_HOME" "$XDG_CONFIG_HOME" "$XDG_CACHE_HOME" "$PROJECT_DIR/logs"

"$GODOT_BIN" --headless --path "$PROJECT_DIR" --script res://tools/tests/run_tests.gd \
  2>&1 | tee "$PROJECT_DIR/logs/tests.log"
status="${PIPESTATUS[0]}"
echo "tests_exit=$status"
exit "$status"
