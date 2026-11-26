# Phase 1 — Infrastructure Skeleton, Networks & HAProxy #1

**Branch:** `dev/Ouarezki-hamza`  
**Owner:** Member 1 (Infrastructure, Load Balancing & Monitoring)  
**Date:** 2026-11-26  

---

## Summary of Changes

Phase 1 establishes the core Docker Compose network isolation, repository hygiene rules, HAProxy #1 public load balancer configuration, and a standalone testing override so Member 1 can verify routing and health checks independently of Member 2 and Member 3.

### Files Modified & Created

| File | Action | Purpose |
|---|---|---|
| `.gitignore` | Updated | Ignores `.env`, `node_modules/`, LaTeX build outputs (`*.aux`, `*.log`, `*.pdf`, etc.), Docker data volumes, test result logs/CSVs, and editor files. |
| `.gitattributes` | Created | Enforces LF line endings on `*.sh`, `*.yml`, `*.yaml`, `*.cfg`, `*.ini`, `*.sql`, and `Dockerfile` across Windows/Linux developers (aligned with Member 2's branch). |
| `.env.example` | Updated | Documents environment variables for HAProxy (`HAPROXY_HTTP_PORT`, `HAPROXY_STATS_PORT`), Database tier (`APP_DB_NAME`, `APP_DB_USER`, `APP_DB_PASSWORD`, `PG_SUPERUSER_PASSWORD`, `PG_REPLICATION_PASSWORD`), and `JWT_SECRET`. |
| `haproxy/haproxy.cfg` | Implemented | Configures HAProxy #1 on `:80` and `:8404/stats` with `roundrobin` balancing, active HTTP health checks, Docker embedded DNS resolution, and `X-Backend-Server` response headers. |
| `docker-compose.yml` | Updated | Defines the 3 isolated networks (`frontend-net`, `app-net`, `db-net` with `internal: true`), Member 1's `haproxy` service, and separated merge blocks for Members 2 and 3. |
| `docker-compose.standalone.yml` | Created | Provides lightweight temporary stubs (`nginx:alpine` frontend + 3 `node:20-alpine` app replicas) for standalone infrastructure testing without modifying `frontend/` or `backend/`. |

---

## Key Architectural Decisions

1. **Three-Network Isolation (`docker-compose.yml`):**
   - `frontend-net`: Connects `haproxy` (#1), `frontend`, and `app1..app3`.
   - `app-net`: Connects `app1..app3` to `pgbouncer`.
   - `db-net` (`internal: true`): Strictly isolated; only `pgbouncer` bridges `app-net` and `db-net`.

2. **HAProxy #1 Configuration (`haproxy/haproxy.cfg`):**
   - **Routing:** `path_beg /api` routes to `api_servers`; all other traffic (`/`) routes to `frontend_servers`.
   - **Load Balancing:** `balance roundrobin` on `api_servers` (valid because JWT makes Express replicas stateless, requiring no sticky sessions).
   - **Health Checks:** `option httpchk GET /health` with `http-check expect status 200` and `inter 2s fall 2 rise 2` (~4s failure detection and recovery).
   - **Dynamic Docker DNS:** Uses `resolvers docker_dns` (`127.0.0.11:53`) with `init-addr libc,none` so HAProxy starts even if a backend is down and re-resolves container IPs automatically after `kill-node.sh` / `restore-node.sh`.
   - **Observability:** Adds `X-Backend-Server: <server_name>` on `/api` responses and exposes the HAProxy dashboard at `:8404/stats`.

3. **Non-Intrusive Standalone Testing (`docker-compose.standalone.yml`):**
   - Keeps `frontend/` and `backend/` clean for Member 3 while allowing full routing, health-check, and failover testing via:
     ```bash
     docker compose -f docker-compose.yml -f docker-compose.standalone.yml up -d
     ```

---

## Validation Log

- `docker compose -f docker-compose.yml -f docker-compose.standalone.yml config --quiet`: **Passed (exit 0)**.
- `docker compose ... exec -T haproxy haproxy -c -f /usr/local/etc/haproxy/haproxy.cfg`: **Passed**.
- Live routing & load-balancing verification (`http://localhost/`, `http://localhost/api/ping`, `http://localhost:8404/stats`): **Passed**:
  - `GET /` → `200 OK`, `X-Backend-Tier: frontend`
  - `GET /api/ping` (6 consecutive requests) → `200 OK`, rotating `X-Backend-Server` across `app2`, `app3`, `app1`, `app2`, `app3`, `app1`
  - `GET http://localhost:8404/stats` → `200 OK` (32,176 bytes)
