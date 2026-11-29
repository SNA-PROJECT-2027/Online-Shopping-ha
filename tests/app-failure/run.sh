#!/usr/bin/env bash
# Test 1: Automated App-Node Failure & Recovery Test
# Sends continuous /api requests while killing and restoring an app node.
# Usage: bash tests/app-failure/run.sh [app1|app2|app3] [api_path]
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/../../scripts/_infra-common.sh"

NODE="$(validate_app_node "${1:-app2}")"
API_PATH="${2:-/api/ping}"

RESULTS_DIR="$SCRIPT_DIR/results"
mkdir -p "$RESULTS_DIR"
STAMP="$(date +%Y%m%d-%H%M%S)"
REQ_LOG="$RESULTS_DIR/requests-${STAMP}.csv"
SUMMARY_LOG="$RESULTS_DIR/summary-${STAMP}.log"
PHASE_FILE="$RESULTS_DIR/.current_phase"

TARGET_URL="http://localhost:${HAPROXY_HTTP_PORT}${API_PATH}"

if ! curl -sf "$TARGET_URL" >/dev/null 2>&1; then
  echo "ERROR: HAProxy #1 is not reachable at $TARGET_URL. Run 'bash scripts/up.sh' first." >&2
  exit 1
fi

echo "phase,timestamp,http_code,backend_server" > "$REQ_LOG"
echo "baseline" > "$PHASE_FILE"

# Background probe sending a request every 0.3s and recording status + X-Backend-Server
probe_loop() {
  while [ -f "$PHASE_FILE" ]; do
    local phase ts hdrs code srv
    phase="$(cat "$PHASE_FILE" 2>/dev/null || echo "unknown")"
    ts="$(date +%H:%M:%S)"
    hdrs="$(curl -s -D - -o /dev/null -w "\nHTTP_CODE:%{http_code}\n" --max-time 2 "$TARGET_URL" 2>/dev/null || echo "HTTP_CODE:000")"
    code="$(echo "$hdrs" | tr -d '\r' | awk -F':' '/^HTTP_CODE:/ { gsub(/[^0-9]/, "", $2); print $2; exit }')"
    srv="$(echo "$hdrs" | tr -d '\r' | awk -F': ' 'tolower($1)=="x-backend-server" { print $2; exit }')"
    echo "${phase},${ts},${code:-000},${srv:-none}" >> "$REQ_LOG"
    sleep 0.3
  done
}

cleanup() {
  rm -f "$PHASE_FILE"
}
trap cleanup EXIT

echo "=== Test 1: Automated App-Node Failure & Recovery ($NODE) ===" | tee "$SUMMARY_LOG"
echo "Target    : $TARGET_URL" | tee -a "$SUMMARY_LOG"
echo "Timestamp : $(date -Iseconds)" | tee -a "$SUMMARY_LOG"
echo "" | tee -a "$SUMMARY_LOG"

probe_loop &
PROBE_PID=$!

echo "[1/3] Baseline phase (4s) — all nodes UP..." | tee -a "$SUMMARY_LOG"
sleep 4

echo "degraded" > "$PHASE_FILE"
echo "[2/3] Failure phase — killing '$NODE'..." | tee -a "$SUMMARY_LOG"
bash "$REPO_ROOT/scripts/kill-node.sh" "$NODE" | tee -a "$SUMMARY_LOG"
sleep 5

echo "recovered" > "$PHASE_FILE"
echo "[3/3] Recovery phase — restoring '$NODE'..." | tee -a "$SUMMARY_LOG"
bash "$REPO_ROOT/scripts/restore-node.sh" "$NODE" | tee -a "$SUMMARY_LOG"
sleep 4

rm -f "$PHASE_FILE"
wait "$PROBE_PID" 2>/dev/null || true

echo "" | tee -a "$SUMMARY_LOG"
echo "=== Request Summary by Phase ===" | tee -a "$SUMMARY_LOG"
awk -F',' 'NR > 1 {
  total[$1]++
  if ($3 == "200") ok[$1]++
  else fail[$1]++
  srv[$1 ":" $4]++
}
END {
  split("baseline degraded recovered", phases, " ")
  for (i = 1; i <= 3; i++) {
    p = phases[i]
    printf "  %-10s total=%-3d http_200=%-3d errors=%-3d\n", p, total[p]+0, ok[p]+0, fail[p]+0
    for (k in srv) {
      if (index(k, p ":") == 1) {
        s = substr(k, length(p) + 2)
        printf "      %-8s -> %d\n", s, srv[k]
      }
    }
  }
}' "$REQ_LOG" | tee -a "$SUMMARY_LOG"

echo "" | tee -a "$SUMMARY_LOG"
echo "Saved CSV     : $REQ_LOG"
echo "Saved summary : $SUMMARY_LOG"
