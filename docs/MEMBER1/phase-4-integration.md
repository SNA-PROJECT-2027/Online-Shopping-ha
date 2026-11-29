# Phase 4 — Full-Stack Integration (All 3 Members)

**Status:** Completed & Live-Verified  
**Compose File:** [docker-compose.yml](../../docker-compose.yml)

---

## Integration Summary

Merged Member 3's application tier (`frontend` React/Nginx + `app1`/`app2`/`app3` Node/Express API + unified PostgreSQL schema) from `origin/main` (`e08a5e2`) into `dev/Ouarezki-hamza` with Member 1 (`haproxy`) and Member 2 (`etcd`, `pg1`, `pg2`, `haproxy-db`, `pgbouncer`).

### Fix Applied During Integration
- Updated [frontend/Dockerfile](../../frontend/Dockerfile) line 7 from `npm ci` to `npm install` because `frontend/package-lock.json` was missing `yaml@2.9.1`.

---

## Verification Results (2026-11-29)

1. **Full-Stack Startup (`bash scripts/up.sh --full`):**
   - All 10 containers started cleanly (`haproxy`, `frontend`, `app1`..`app3`, `pgbouncer`, `haproxy-db`, `pg1`, `pg2`, `etcd`) and reached healthy status.

2. **Strict Network Isolation (probed from `app1`):**
   - `pgbouncer:6432` → `REACHABLE` (`app-net`)
   - `pg1:5432` → `TIMEOUT` (`db-net` isolated)
   - `etcd:2379` → `TIMEOUT` (`db-net` isolated)

3. **Live Full-Stack Endpoints (via HAProxy #1):**
   - `GET /` → `200` (XIV React/Nginx frontend)
   - `GET /api/ping` → `200`
   - `GET /api/products` → `200` (live PostgreSQL query via PgBouncer)
   - `GET /api/topology` → `200`

4. **Test 3 — Load Distribution (`bash tests/lb-distribution/run.sh 150 10 /api/products`):**
   - `150/150` HTTP `200` in `1.77s` (`84.8 req/s`, `p50=77.2ms`, `p95=472.2ms`)
   - Exact **`50 / 50 / 50` (`33.3%`)** distribution across `app1`, `app2`, `app3`

5. **Test 1 — App-Node Failure & Recovery (`bash tests/app-failure/run.sh app2 /api/products`):**
   - `kill-node.sh` marked `app2` `DOWN` after `10s`; `restore-node.sh` restored `app2` `UP` after `7s`
   - `baseline`: `6/6` HTTP `200` (`app1=2`, `app2=2`, `app3=2`)
   - `degraded`: `11/13` HTTP `200` (`2` errors during `fall 2 @ 2s` detection window; `app1=5`, `app3=5` served cleanly)
   - `recovered`: `16/16` HTTP `200` (`app1=7`, `app2=2`, `app3=7` — automatic recovery)
