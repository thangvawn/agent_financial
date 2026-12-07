#!/usr/bin/env bash
# Production public supervisor for Northstar Finance Lab (Linux / proot VPS)
# Manages Trading Office + FastAPI Backend + optional Cloudflare Named/Quick Tunnel + log rotation.
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/northstar}"
PORT="${PORT:-8000}"
OFFICE_SOCK="/run/northstar-office/engine.sock"
MAX_LOG_BYTES=$((10 * 1024 * 1024))

load_env() {
  if [ -f "${APP_DIR}/.env" ]; then
    set -a
    # shellcheck disable=SC1091
    source "${APP_DIR}/.env"
    set +a
  fi
}

trim_log() {
  local f="$1"
  if [ -f "$f" ] && [ "$(wc -c < "$f" 2>/dev/null || echo 0)" -gt "$MAX_LOG_BYTES" ]; then
    tail -c $((2 * 1024 * 1024)) "$f" > "${f}.tmp" && mv "${f}.tmp" "$f"
  fi
}

start_office() {
  mkdir -p /run/northstar-office /var/lib/northstar-office
  if [ -S "$OFFICE_SOCK" ] && pgrep -f "uvicorn service:app" >/dev/null 2>&1; then
    return 0
  fi
  pkill -f "uvicorn service:app" 2>/dev/null || true
  rm -f "$OFFICE_SOCK"
  load_env
  export GOOGLE_API_KEY="${GOOGLE_API_KEY:-${GEMINI_API_KEY:-}}"
  export TRADINGAGENTS_OUTPUT_LANGUAGE="${TRADINGAGENTS_OUTPUT_LANGUAGE:-Vietnamese}"
  export PYTHONUNBUFFERED=1
  (
    cd "${APP_DIR}/office/service"
    nohup "${APP_DIR}/.venv/bin/python" -m uvicorn service:app \
      --uds "$OFFICE_SOCK" --loop auto --http auto --no-access-log \
      </dev/null >> "${APP_DIR}/office.log" 2>&1 &
    echo $! > "${APP_DIR}/office.pid"
  )
  for _ in $(seq 1 60); do
    [ -S "$OFFICE_SOCK" ] && return 0
    sleep 0.5
  done
  echo "[ERROR] Trading Office failed to bind $OFFICE_SOCK" >&2
  return 1
}

start_backend() {
  if curl -sf --max-time 5 --retry 2 --retry-delay 1 "http://127.0.0.1:${PORT}/ready" >/dev/null 2>&1; then
    return 0
  fi
  pkill -f "uvicorn risk_dashboard.api.main:app" 2>/dev/null || true
  sleep 1
  load_env
  export PYTHONPATH="${APP_DIR}/src"
  export PYTHONUNBUFFERED=1
  export SQLITE_JOURNAL_MODE="${SQLITE_JOURNAL_MODE:-DELETE}"
  export SQLITE_CACHE_SIZE_KB="${SQLITE_CACHE_SIZE_KB:-16384}"
  export ENABLE_SOCIAL_WORKER="${ENABLE_SOCIAL_WORKER:-0}"
  export ENABLE_API_DOCS="${ENABLE_API_DOCS:-0}"
  (
    cd "$APP_DIR"
    nohup "${APP_DIR}/.venv/bin/uvicorn" risk_dashboard.api.main:app \
      --host 0.0.0.0 --port "$PORT" --workers 1 \
      --loop auto --http auto --no-access-log \
      --limit-concurrency 120 --timeout-keep-alive 30 --proxy-headers \
      </dev/null >> "${APP_DIR}/uvicorn.log" 2>&1 &
    echo $! > "${APP_DIR}/uvicorn.pid"
  )
  for _ in $(seq 1 40); do
    curl -sf "http://127.0.0.1:${PORT}/ready" >/dev/null 2>&1 && return 0
    sleep 0.5
  done
  echo "[ERROR] Backend failed readiness check on port $PORT" >&2
  return 1
}

start_tunnel() {
  load_env
  if [ "${PUBLIC_MODE:-tunnel}" = "direct" ]; then
    return 0
  fi
  if [ "${PUBLIC_MODE:-tunnel}" = "fixed" ] && [ -z "${CLOUDFLARE_TUNNEL_TOKEN:-}" ] &&
      { [ -z "${NGROK_AUTHTOKEN:-}" ] || [ -z "${NGROK_DOMAIN:-}" ]; }; then
    echo "[ERROR] Fixed HTTPS requires a configured named tunnel or reserved ngrok domain." >&2
    return 1
  fi
  if [ -n "${NGROK_AUTHTOKEN:-}" ] && [ -x /usr/local/bin/ngrok ] &&
      { [ "${PUBLIC_MODE:-tunnel}" != "fixed" ] || [ -n "${NGROK_DOMAIN:-}" ]; }; then
    pgrep -f "ngrok http" >/dev/null 2>&1 && return 0
    /usr/local/bin/ngrok config add-authtoken "$NGROK_AUTHTOKEN" >/dev/null 2>&1 || true
    local domain_arg=()
    [ -n "${NGROK_DOMAIN:-}" ] && domain_arg=(--url="$NGROK_DOMAIN")
    nohup /usr/local/bin/ngrok http "${domain_arg[@]}" "http://127.0.0.1:${PORT}" \
      --log=stdout </dev/null >> "${APP_DIR}/ngrok.log" 2>&1 &
    echo $! > "${APP_DIR}/ngrok.pid"
    echo "[OK] Started Ngrok fixed HTTPS tunnel (${NGROK_DOMAIN:-dynamic})."
    return 0
  fi
  if [ ! -x /usr/local/bin/cloudflared ]; then
    [ "${PUBLIC_MODE:-tunnel}" != "fixed" ] && return 0
    echo "[ERROR] No fixed tunnel client is available." >&2
    return 1
  fi
  if pgrep -f "cloudflared tunnel" >/dev/null 2>&1; then
    return 0
  fi
  if [ -n "${CLOUDFLARE_TUNNEL_TOKEN:-}" ]; then
    TUNNEL_TOKEN="$CLOUDFLARE_TUNNEL_TOKEN" nohup /usr/local/bin/cloudflared tunnel --no-autoupdate --protocol http2 \
      run \
      </dev/null >> "${APP_DIR}/cloudflared.log" 2>&1 &
    echo $! > "${APP_DIR}/cloudflared.pid"
    echo "[OK] Started Cloudflare Named Tunnel (fixed URL)."
  elif [ "${PUBLIC_MODE:-tunnel}" != "fixed" ]; then
    : > "${APP_DIR}/cloudflared.log"
    nohup /usr/local/bin/cloudflared tunnel --no-autoupdate --protocol http2 \
      --url "http://127.0.0.1:${PORT}" \
      </dev/null >> "${APP_DIR}/cloudflared.log" 2>&1 &
    echo $! > "${APP_DIR}/cloudflared.pid"
    for _ in $(seq 1 25); do
      url=$(grep -aoE 'https://[a-zA-Z0-9-]+\.trycloudflare\.com' "${APP_DIR}/cloudflared.log" | tail -n 1 || true)
      if [ -n "$url" ]; then
        echo "TUNNEL_URL=$url"
        return 0
      fi
      sleep 1
    done
  fi
}

cmd_status() {
  echo "=== Processes ==="
  ps aux --sort=-%mem | grep -E "uvicorn|cloudflared" | grep -v grep | awk '{printf "%s %s PID=%s RAM=%.1fMB\n", $11, $12, $2, $6/1024}' || true
  echo "=== Ready ==="
  curl -sS -m 5 "http://127.0.0.1:${PORT}/ready" || echo "UNREACHABLE"
  echo ""
  if [ -f "${APP_DIR}/cloudflared.log" ]; then
    url=$(grep -aoE 'https://[a-zA-Z0-9-]+\.trycloudflare\.com' "${APP_DIR}/cloudflared.log" | tail -n 1 || true)
    [ -n "$url" ] && echo "TUNNEL_URL=$url"
  fi
}

cmd_watchdog() {
  echo "[OK] Watchdog active (interval 20s)."
  while true; do
    trim_log "${APP_DIR}/uvicorn.log"
    trim_log "${APP_DIR}/office.log"
    trim_log "${APP_DIR}/cloudflared.log"
    start_office || true
    start_backend || true
    start_tunnel || true
    sleep 20
  done
}

case "${1:-start}" in
  start)    start_office && start_backend && start_tunnel ;;
  stop)     pkill -f "cloudflared tunnel" 2>/dev/null || true
            pkill -f "uvicorn risk_dashboard.api.main:app" 2>/dev/null || true
            pkill -f "uvicorn service:app" 2>/dev/null || true
            echo "[OK] Stopped all services." ;;
  status)   cmd_status ;;
  watchdog) cmd_watchdog ;;
  *)        echo "Usage: $0 {start|stop|status|watchdog}" >&2; exit 2 ;;
esac
