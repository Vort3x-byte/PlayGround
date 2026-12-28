#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
CAPTURE_URL="${CAPTURE_URL:?CAPTURE_URL must be set}"
CAPTURE_DIR="${CAPTURE_DIR:?CAPTURE_DIR must be set}"
SESSION="capture-$$"

run() {
  /usr/bin/time -p "$@"
}

run mkdir -p "$CAPTURE_DIR"
run test -n "$CAPTURE_URL"
run /usr/bin/which playwright-cli

close_browser() {
  /usr/bin/time -p playwright-cli -s="$SESSION" close >/dev/null 2>&1 || true
}
trap close_browser EXIT

if ! run playwright-cli -s="$SESSION" open "$CAPTURE_URL" >"$CAPTURE_DIR/browser.log" 2>&1; then
  cat "$CAPTURE_DIR/browser.log" >&2
  exit 75
fi

validate_render() {
  local output="$CAPTURE_DIR/render-check.txt"
  if ! run playwright-cli --raw -s="$SESSION" eval "async () => { await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); const c = document.querySelector('#game'); const start = document.querySelector('#start-screen.visible'); const button = document.querySelector('#play-btn'); if (!c || !start || !button || !button.getClientRects().length || c.width < 100 || c.height < 100) return 'RENDER_DEFECT'; const px = c.getContext('2d').getImageData(Math.floor(c.width/2), Math.floor(c.height/2), 1, 1).data; return px[3] > 0 ? 'RENDER_OK' : 'RENDER_DEFECT'; }" >"$output" 2>&1; then
    cat "$output" >&2
    exit 75
  fi
  if ! grep -q 'RENDER_OK' "$output"; then
    cat "$output" >&2
    echo "The page loaded, but the game did not render its expected title screen." >&2
    exit 1
  fi
}

validate_render
run playwright-cli -s="$SESSION" resize 1280 800
run playwright-cli -s="$SESSION" screenshot --filename="$CAPTURE_DIR/final-desktop.png"
run playwright-cli -s="$SESSION" resize 390 844
validate_render
run playwright-cli -s="$SESSION" screenshot --filename="$CAPTURE_DIR/final-mobile.png"
run test -s "$CAPTURE_DIR/final-desktop.png"
run test -s "$CAPTURE_DIR/final-mobile.png"
