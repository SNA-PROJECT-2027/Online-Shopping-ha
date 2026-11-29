#!/usr/bin/env bash
# Test 3: Load-Balancing Distribution Test via HAProxy #1
# Usage: bash tests/lb-distribution/run.sh [total_requests] [concurrency] [api_path]
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/../../scripts/_infra-common.sh"

TOTAL_REQUESTS="${1:-300}"
CONCURRENCY="${2:-10}"
API_PATH="${3:-/api/ping}"

RESULTS_DIR="$SCRIPT_DIR/results"
mkdir -p "$RESULTS_DIR"
STAMP="$(date +%Y%m%d-%H%M%S)"
REPORT_FILE="$RESULTS_DIR/lb-distribution-${STAMP}.log"
CSV_FILE="$RESULTS_DIR/haproxy-stats-${STAMP}.csv"

TARGET_URL="http://localhost:${HAPROXY_HTTP_PORT}${API_PATH}"
DOCKER_TARGET_URL="http://host.docker.internal:${HAPROXY_HTTP_PORT}${API_PATH}"

if ! curl -sf "$TARGET_URL" >/dev/null 2>&1; then
  echo "ERROR: HAProxy #1 is not reachable at $TARGET_URL. Run 'bash scripts/up.sh' first." >&2
  exit 1
fi

echo "=== Test 3: Load-Balancing Distribution ===" | tee "$REPORT_FILE"
echo "Target      : $TARGET_URL" | tee -a "$REPORT_FILE"
echo "Requests    : $TOTAL_REQUESTS (concurrency: $CONCURRENCY)" | tee -a "$REPORT_FILE"
echo "Timestamp   : $(date -Iseconds)" | tee -a "$REPORT_FILE"
echo "" | tee -a "$REPORT_FILE"

# Run concurrent load test using the already-available node:20-alpine image
docker run --rm --add-host=host.docker.internal:host-gateway node:20-alpine node -e "
const total = ${TOTAL_REQUESTS};
const conc = ${CONCURRENCY};
const url = '${DOCKER_TARGET_URL}';

async function main() {
  let sent = 0, ok = 0, fail = 0;
  const counts = {};
  const latencies = [];
  const t0 = Date.now();

  async function worker() {
    while (true) {
      const idx = sent++;
      if (idx >= total) break;
      const start = performance.now();
      try {
        const res = await fetch(url);
        const srv = res.headers.get('x-backend-server') || 'unknown';
        await res.arrayBuffer();
        const ms = performance.now() - start;
        latencies.push(ms);
        if (res.ok) {
          ok++;
          counts[srv] = (counts[srv] || 0) + 1;
        } else {
          fail++;
        }
      } catch {
        fail++;
      }
    }
  }

  await Promise.all(Array.from({ length: conc }, () => worker()));
  const elapsedSec = (Date.now() - t0) / 1000;
  latencies.sort((a, b) => a - b);
  const p50 = latencies[Math.floor(latencies.length * 0.5)] || 0;
  const p95 = latencies[Math.floor(latencies.length * 0.95)] || 0;

  console.log('Completed   : ' + total + ' requests in ' + elapsedSec.toFixed(2) + 's (' + (total / elapsedSec).toFixed(1) + ' req/s)');
  console.log('HTTP 2xx    : ' + ok);
  console.log('Failed      : ' + fail);
  console.log('Latency     : p50=' + p50.toFixed(1) + 'ms, p95=' + p95.toFixed(1) + 'ms');
  console.log('');
  console.log('X-Backend-Server Distribution:');
  for (const [k, v] of Object.entries(counts).sort()) {
    const pct = ((v / total) * 100).toFixed(1);
    console.log('  ' + k.padEnd(8) + ': ' + String(v).padStart(4) + ' (' + pct + '%)');
  }
  if (fail > 0) process.exitCode = 1;
}
main();
" | tee -a "$REPORT_FILE"

echo "" | tee -a "$REPORT_FILE"
echo "HAProxy :${HAPROXY_STATS_PORT}/stats (api_servers):" | tee -a "$REPORT_FILE"
curl -sf "http://localhost:${HAPROXY_STATS_PORT}/stats;csv" > "$CSV_FILE"
awk -F',' '$1 == "api_servers" && $2 ~ /^app[1-3]$/ { printf "  %-8s status=%-6s total_sessions=%s\n", $2, $18, $8 }' "$CSV_FILE" | tee -a "$REPORT_FILE"

echo "" | tee -a "$REPORT_FILE"
echo "Saved report : $REPORT_FILE"
echo "Saved stats  : $CSV_FILE"
