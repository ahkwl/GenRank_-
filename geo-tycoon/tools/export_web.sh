#!/usr/bin/env bash
set -euo pipefail
PROJECT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
GODOT_BIN="${GODOT_BIN:-/home/mwaji/.local/bin/godot}"

export XDG_DATA_HOME="$PROJECT_DIR/.godot-xdg/data"
export XDG_CONFIG_HOME="$PROJECT_DIR/.godot-xdg/config"
export XDG_CACHE_HOME="$PROJECT_DIR/.godot-xdg/cache"
mkdir -p "$XDG_DATA_HOME" "$XDG_CONFIG_HOME" "$XDG_CACHE_HOME" "$PROJECT_DIR/logs" "$PROJECT_DIR/build/web"

# 사용자 홈의 기본 export_templates를 프로젝트 XDG 데이터 디렉토리로 심볼릭 링크 연결
USER_TEMPLATES="$HOME/.local/share/godot/export_templates"
if [ -d "$USER_TEMPLATES" ]; then
  mkdir -p "$XDG_DATA_HOME/godot"
  rm -rf "$XDG_DATA_HOME/godot/export_templates"
  ln -s "$USER_TEMPLATES" "$XDG_DATA_HOME/godot/export_templates"
fi

"$GODOT_BIN" --headless --path "$PROJECT_DIR" --export-release "Web" "$PROJECT_DIR/build/web/index.html" \
  2>&1 | tee "$PROJECT_DIR/logs/export_web.log"
status="${PIPESTATUS[0]}"
echo "export_exit=$status"
exit "$status"
