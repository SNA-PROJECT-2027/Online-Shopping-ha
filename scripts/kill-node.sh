#!/usr/bin/env bash
# Simulate a sudden app server crash and verify HAProxy removes it from rotation.
# Usage: ./scripts/kill-node.sh [app1|app2|app3]   (default: app2)

. "$(dirname "$0")/_infra-common.sh"

NODE="$(validate_app_node "${1:-app2}")"
start_ts=$(date +%s)

echo "[kill-node] Current HAProxy state for $NODE: $(haproxy_server_status api_servers "$NODE" || echo 'unknown')"
echo "[kill-node] Killing container '$NODE' to simulate an unexpected crash..."
compose_cmd kill "$NODE" >/dev/null 2>&1 || compose_cmd stop "$NODE" >/dev/null

echo "[kill-node] Waiting for HAProxy health check (GET /health, fall 2 @ 2s) to mark $NODE DOWN..."
marked_down=""
for _ in $(seq 1 25); do
  status=$(haproxy_server_status api_servers "$NODE" || true)
  if [ "$status" = "DOWN" ]; then
    marked_down=1
    break
  fi
  sleep 1
done

elapsed=$(( $(date +%s) - start_ts ))
if [ -n "$marked_down" ]; then
  echo "[kill-node] SUCCESS: HAProxy marked '$NODE' DOWN after ${elapsed}s."
else
  echo "[kill-node] WARNING: '$NODE' was killed, but HAProxy status is '${status:-unknown}' after ${elapsed}s." >&2
  exit 1
fi

echo "[kill-node] Restore it later with: ./scripts/restore-node.sh $NODE"
