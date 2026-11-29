# Phase 3 — Automated Load-Balancing & App-Failure Tests

**Status:** Completed & Live-Verified (Standalone Stack)  
**Scripts:** [tests/lb-distribution/run.sh](../../tests/lb-distribution/run.sh), [tests/app-failure/run.sh](../../tests/app-failure/run.sh)

---

## Test 3 — Load-Balancing Distribution (`tests/lb-distribution/run.sh`)

- **Command:** `bash tests/lb-distribution/run.sh 300 10 /api/ping`
- **Target:** `http://localhost:80/api/ping` via HAProxy #1 (`roundrobin`)
- **Tooling:** Concurrent `node:20-alpine` worker pool (10 concurrent workers, 300 total requests) + HAProxy `:8404/stats;csv` snapshot.

### Observed Results (2026-11-29)
- **Throughput:** 300 requests completed in `1.56s` (`192.2 req/s`)
- **HTTP 2xx / Failed:** `300` / `0`
- **Latency:** `p50 = 39.6ms`, `p95 = 126.4ms`
- **`X-Backend-Server` Distribution:**
  - `app1`: `100` (`33.3%`)
  - `app2`: `100` (`33.3%`)
  - `app3`: `100` (`33.3%`)
- **HAProxy `:8404/stats` (`api_servers`):** all 3 backends `UP`, cumulative session counters balanced (`app1=123`, `app2=113`, `app3=123`).

---

## Test 1 — App-Node Failure & Recovery (`tests/app-failure/run.sh`)

- **Command:** `bash tests/app-failure/run.sh app2 /api/ping`
- **Procedure:** Continuous `GET /api/ping` probe (every `0.3s`) across 3 phases:
  1. **Baseline (4s):** all 3 nodes `UP`.
  2. **Degraded:** `scripts/kill-node.sh app2` kills `app2` (`docker kill`), waits for HAProxy `GET /health` (`fall 2 @ 2s`) to mark `app2` `DOWN`.
  3. **Recovery:** `scripts/restore-node.sh app2` restarts `app2`, waits for `rise 2 @ 2s` to mark `app2` `UP`.

### Observed Results (2026-11-29)
- **Failure detection:** HAProxy marked `app2` `DOWN` after `10s`.
- **Recovery detection:** HAProxy marked `app2` `UP` after `8s`.
- **Per-Phase Request Summary:**
  - `baseline`: `5` total, `5` HTTP 200, `0` errors (`app1=2`, `app2=1`, `app3=2`)
  - `degraded`: `11` total, `9` HTTP 200, `2` errors (during the `fall 2 @ 2s` detection window before HAProxy marked `app2` `DOWN`; remaining traffic routed cleanly to `app1=4`, `app3=4`)
  - `recovered`: `14` total, `14` HTTP 200, `0` errors (`app1=6`, `app2=3`, `app3=5` — automatic re-entry into round-robin)
