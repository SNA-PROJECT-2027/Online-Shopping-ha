# Infrastructure Changelog (Member 1)

Running log of all infrastructure, load balancing, scripting, testing, and documentation changes on `dev/Ouarezki-hamza`.

---

## [Phase 4] — 2026-11-29: Full-Stack Integration (All 3 Members)
- **Phase Doc:** [docs/MEMBER1/phase-4-integration.md](phase-4-integration.md)
- **Changes:**
  - Merged `origin/main` (`e08a5e2`, Member 3 React/Nginx frontend + Express API + unified PostgreSQL schema) into `dev/Ouarezki-hamza`.
  - Updated `frontend/Dockerfile` (`npm ci` → `npm install`) to unblock Docker image build with out-of-sync `package-lock.json`.
- **Verification:**
  - `bash scripts/up.sh --full` started all 10 containers cleanly (`haproxy`, `frontend`, `app1`..`app3`, `pgbouncer`, `haproxy-db`, `pg1`, `pg2`, `etcd`).
  - Verified strict network isolation from `app1`: `pgbouncer:6432` reachable, `pg1:5432` and `etcd:2379` blocked (`TIMEOUT`).
  - Verified live routes: `GET /` (200), `GET /api/ping` (200), `GET /api/products` (200), `GET /api/topology` (200).
  - **Test 3 on `/api/products`:** `150/150` HTTP 200 in `1.77s` (`84.8 req/s`), exact `50 / 50 / 50` (`33.3%`) split across `app1`, `app2`, `app3`.
  - **Test 1 on `/api/products`:** `kill-node.sh` marked `app2` `DOWN` in `10s`, `restore-node.sh` restored `UP` in `7s`; `baseline` `6/6`, `degraded` `11/13` (2 errors in detection window), `recovered` `16/16`.

---

## [Phase 3] — 2026-11-29: Automated Load-Distribution & App-Failure Tests
- **Phase Doc:** [docs/MEMBER1/phase-3-tests.md](phase-3-tests.md)
- **Changes:**
  - Fixed syntax error in `scripts/_infra-common.sh` and live-verified Phase 2 scripts (`up.sh`, `kill-node.sh app2`, `restore-node.sh app2`) in Git Bash.
  - Created `tests/lb-distribution/run.sh` (concurrent `node:20-alpine` load test + `X-Backend-Server` tally + `:8404/stats;csv` capture).
  - Created `tests/app-failure/run.sh` (continuous `/api` probe across baseline, `kill-node.sh`, and `restore-node.sh` phases).
- **Verification:**
  - **Test 3 (`lb-distribution`):** `300/300` HTTP 200 in `1.56s` (`192.2 req/s`), exact `100 / 100 / 100` (`33.3%`) split across `app1`, `app2`, `app3`.
  - **Test 1 (`app-failure`):** `kill-node.sh` marked `app2` `DOWN` in `10s`; `restore-node.sh` restored `app2` `UP` in `8s`. Baseline `5/5` 200, Degraded `9/11` 200 (2 errors during `fall 2 @ 2s` detection window), Recovered `14/14` 200.

---

## [Phase 3 – Test 1] — 2026-11-29: App-Node Failure & Recovery — Live Verified
- **Test:** Manual node-failure test against the running standalone stack (`docker-compose.yml` + `docker-compose.standalone.yml`)
- **Procedure:**
  1. Confirmed all 3 app nodes healthy: `app1`, `app2`, `app3` rotating in round-robin via HAProxy.
  2. Stopped `app2` with `docker stop online-shopping-ha-app2-1` to simulate a hard crash.
  3. Sent 9 consecutive `GET /api/ping` requests → all succeeded; only `app1` and `app3` served (zero errors, zero downtime).
  4. Restarted `app2` with `docker start online-shopping-ha-app2-1`.
  5. Waited ~8s for HAProxy health check to detect recovery.
  6. Sent 9 more requests → full 3-node round-robin (`app3` → `app1` → `app2`) automatically resumed.
- **Evidence:**
  - **During failure:** 9 requests alternated `app1` ↔ `app3` with zero errors.
  - **After recovery:** 9 requests rotated cleanly `app3` → `app1` → `app2` (all 3 nodes back).
- **Result:** ✅ **PASSED** — HAProxy detects failure automatically (health check every 2s), reroutes with zero dropped requests, and re-adds recovered node without manual intervention.

---

## [Docs] — 2026-11-27: Member 1 Master Roadmap & Progress Checklist
- **Progress Tracker:** [docs/MEMBER1_PROGRESS.md](MEMBER1_PROGRESS.md)
- **Changes:**
  - Created `docs/MEMBER1_PROGRESS.md` containing the full Phase 1–5 roadmap, current status table, and detailed checklists for every Member 1 deliverable.

---

## [Phase 2] — 2026-11-26: Lifecycle & App-Node Failover Scripts
- **Phase Doc:** [docs/phases/phase-2-scripts.md](phases/phase-2-scripts.md)
- **Changes:**
  - Added `scripts/_infra-common.sh` (shared Compose mode auto-detection, `.env` CRLF-safe loader, `MSYS_NO_PATHCONV=1`, node validation, HAProxy CSV stats query).
  - Added `scripts/up.sh` and `scripts/down.sh` for clean stack startup, readiness polling, URL printing, and teardown.
  - Added `scripts/kill-node.sh` and `scripts/restore-node.sh` to simulate app node crashes/recoveries and verify HAProxy `DOWN`/`UP` transitions.
- **Verification:**
  - Scripts written with LF line endings; awaiting user execution in Git Bash.

---

## [Phase 1] — 2026-11-26: Core Compose Layout, Network Isolation & HAProxy #1
- **Phase Doc:** [docs/phases/phase-1-infra.md](phases/phase-1-infra.md)
- **Changes:**
  - Synced `dev/Ouarezki-hamza` with `origin/main` (`233bf1f`).
  - Updated `.gitignore` and `.env.example` (aligned with Member 2 DB variables + HAProxy port variables).
  - Added `.gitattributes` to enforce LF line endings on scripts, YAML, HAProxy configs, and Dockerfiles.
  - Implemented `haproxy/haproxy.cfg` (`:80` HTTP routing for `/` and `/api`, `roundrobin`, `GET /health` active checks, Docker DNS `127.0.0.11:53`, `X-Backend-Server` header, `:8404/stats`).
  - Updated `docker-compose.yml` with `frontend-net`, `app-net`, `db-net` (`internal: true`), `haproxy` service, and clean member blocks.
  - Created `docker-compose.standalone.yml` with `nginx:alpine` + `node:20-alpine` stubs for standalone Member 1 validation.
- **Verification:**
  - `docker compose -f docker-compose.yml -f docker-compose.standalone.yml config --quiet` passed (`exit 0`).
  - Live standalone stack verified on Docker Desktop: `haproxy -c` valid, `GET /` returned `200` (`X-Backend-Tier: frontend`), 6 consecutive `GET /api/ping` requests rotated cleanly across `app2` → `app3` → `app1`, and `http://localhost:8404/stats` returned `200`.
