#!/usr/bin/env bash
# Restart a stopped/killed app server and verify HAProxy restores it to UP.
# Usage: ./scripts/restore-node.sh [app1|app2|app3]   (default: app2)

. "$(dirname "$0")/_infra-common.sh"

NODE="$(validate_app_node "${1:-app2}")"
start_ts=$(date +%s)

echo "[restore-node] Starting container '$NODE'..."
compose_cmd start "$NODE" >/dev/null

echo "[restore-node] Waiting for HAProxy health check (GET /health, rise 2 @ 2s) to mark $NODE UP..."
marked_up=""
for _ in $(seq 1 30); do
  status=$(haproxy_server_status api_servers "$NODE" || true)
  if [ "$status" = "UP" ]; then
    marked_up=1
    break
  fi
  sleep 1
done

elapsed=$(( $(date +%s) - start_ts ))
if [ -n "$marked_up" ]; then
  echo "[restore-node] SUCCESS: '$NODE' is back UP in HAProxy after ${elapsed}s."
else
  echo "[restore-node] ERROR: '$NODE' did not return to UP within ${elapsed}s (status='${status:-unknown}')." >&2
  exit 1
fi

echo "[restore-node] Verifying live routing across api_servers (6 requests):"
for i in $(seq 1 6); do
  backend=$(curl -sI "http://localhost:${HAPROXY_HTTP_PORT}/api/ping" | tr -d '\r' | awk -F': ' 'tolower($1)=="x-backend-server"{print $2}')
  echo "  Request $i -> X-Backend-Server: ${backend:-unknown}"
done
