# Member 1 — Presentation Guide (What to Present & Code Explanation)

**Role:** Infrastructure, Load Balancing & Monitoring  
**Module:** Systems & Network Administration (M1-RSE), University of Algiers 1  
**Working Branch:** `dev/Ouarezki-hamza` (integrated with `main`, tagged `v0.1`)  

---

## 1. Quick Pitch — What I Did in This Project

As **Member 1**, I built the **public entry point, network isolation, load balancing, operational automation, and automated HA testing** for the Distributed Online Shopping Platform:

1. **Designed the 3-tier isolated Docker network topology** (`frontend-net`, `app-net`, `db-net` with `internal: true`) in `docker-compose.yml` so the database tier is completely unreachable from the outside or even directly from the app servers.
2. **Configured HAProxy #1** (`haproxy/haproxy.cfg`) as the single public entry point on port `:80`, routing `/` to the React/Nginx frontend and load-balancing `/api` across 3 stateless Express replicas (`app1`, `app2`, `app3`) using **round-robin** and active HTTP `/health` checks, plus a live monitoring dashboard on `:8404/stats`.
3. **Built a standalone testing override** (`docker-compose.standalone.yml`) so I could test routing, load balancing, and failover independently before Member 2 and Member 3 finished their tiers.
4. **Wrote cross-platform (Windows Git Bash + Linux) lifecycle and failover scripts** (`scripts/_infra-common.sh`, `up.sh`, `down.sh`, `kill-node.sh`, `restore-node.sh`).
5. **Wrote and ran automated test suites** for **Test 3 (Load Distribution)** and **Test 1 (App-Node Failure & Recovery)**, both on the standalone stubs and on the full 10-container integrated stack.
6. **Led full-stack integration** (merging Member 2's DB tier and Member 3's App tier into `docker-compose.yml`, fixing a `frontend/Dockerfile` build issue, verifying network isolation, and tagging `v0.1`).

---

## 2. All Files That Concern Member 1

| Category | File Path | Role / What It Does |
|---|---|---|
| **Repo Hygiene** | `.gitignore` | Ignores `.env`, `node_modules/`, LaTeX build outputs, Docker volumes, test result logs/CSVs, OS files. |
| **Repo Hygiene** | `.gitattributes` | Enforces Unix `LF` line endings on `*.sh`, `*.yml`, `*.yaml`, `*.cfg`, `*.ini`, `*.sql`, `Dockerfile`. |
| **Environment** | `.env.example` | Template for HAProxy ports (`HAPROXY_HTTP_PORT`, `HAPROXY_STATS_PORT`), DB credentials, and `JWT_SECRET`. |
| **Orchestration** | `docker-compose.yml` | Defines the 3 networks (`frontend-net`, `app-net`, `db-net`), `haproxy` service, and integrated Member 2 + Member 3 blocks. |
| **Standalone Testing** | `docker-compose.standalone.yml` | Lightweight `nginx:alpine` + 3 `node:20-alpine` stubs for testing Member 1's infra without Member 3's code. |
| **Load Balancer** | `haproxy/haproxy.cfg` | HAProxy #1 config: `:80` routing, `roundrobin`, `GET /health` checks, Docker DNS, `X-Backend-Server` header, `:8404/stats`. |
| **Scripts (Shared)** | `scripts/_infra-common.sh` | Shared Bash helper: Windows Git Bash fixes, `.env` loader, standalone/full auto-detection, HAProxy CSV stats parser. |
| **Scripts (Lifecycle)** | `scripts/up.sh` | Starts the stack (`--standalone`, `--full`, `--build`), waits for HAProxy `:80` & `:8404/stats`, prints URLs. |
| **Scripts (Lifecycle)** | `scripts/down.sh` | Stops and removes containers and networks safely (`--volumes` / `-v` optional). |
| **Scripts (Failover)** | `scripts/kill-node.sh` | Kills an app node (`app1`/`app2`/`app3`) and polls `:8404/stats;csv` until HAProxy marks it `DOWN`. |
| **Scripts (Failover)** | `scripts/restore-node.sh` | Restarts the killed node, polls `:8404/stats;csv` until `UP`, and verifies 6-request rotation. |
| **Test 3** | `tests/lb-distribution/run.sh` | Sends concurrent HTTP requests via `node:20-alpine`, tallies `X-Backend-Server`, saves latency & HAProxy CSV stats. |
| **Test 1** | `tests/app-failure/run.sh` | Sends continuous requests every `0.3s` across `baseline` → `kill-node.sh` (`degraded`) → `restore-node.sh` (`recovered`). |
| **Integration Fix** | `frontend/Dockerfile` | Line 7 changed from `npm ci` to `npm install` during Phase 4 because `package-lock.json` was out of sync. |
| **Phase 5 (Diagram/Report)** | `docs/diagrams/topology.puml`, `report/main.tex` | PlantUML network topology diagram and LaTeX final report assembly (Phase 5). |
| **Documentation** | `docs/MEMBER1/` (`MEMBER1_PROGRESS.md`, `INFRA_CHANGELOG.md`, `phase-1-infra.md` .. `phase-4-integration.md`) | Progress tracker, changelog, and phase-by-phase validation logs. |

---

## 3. All Phases — What to Explain to the Teacher

### Phase 1 — Core Compose, 3-Network Isolation & HAProxy #1 (`2c60f3c`, `79d6a2c`)
- **What I built:**
  - Configured `.gitignore`, `.gitattributes` (preventing Windows `CRLF` issues inside Linux containers), and `.env.example`.
  - Defined the 3 networks in `docker-compose.yml` (`frontend-net`, `app-net`, `db-net` with `internal: true`) and HAProxy #1 (`haproxy:2.9-alpine`).
  - Wrote `haproxy/haproxy.cfg` with path-based routing (`/api` → `api_servers`, `/` → `frontend_servers`), `roundrobin`, active `GET /health` checks, Docker DNS (`127.0.0.11:53`), and `:8404/stats`.
  - Created `docker-compose.standalone.yml` with lightweight stubs so I could validate my work without waiting for Member 2 or Member 3.
- **How I verified it:**
  - `docker compose -f docker-compose.yml -f docker-compose.standalone.yml config --quiet` passed.
  - `haproxy -c -f /usr/local/etc/haproxy/haproxy.cfg` passed.
  - `GET /` returned `200 OK` (`X-Backend-Tier: frontend`), 6x `GET /api/ping` rotated cleanly across `app2` → `app3` → `app1`, and `:8404/stats` returned `200 OK`.

### Phase 2 — Lifecycle & Node Failover Scripts (`bcc5b87`)
- **What I built:**
  - `scripts/_infra-common.sh`, `scripts/up.sh`, `scripts/down.sh`, `scripts/kill-node.sh`, and `scripts/restore-node.sh`.
  - Handled real-world cross-platform issues: Windows Git Bash (`MSYS_NO_PATHCONV=1` so `/api` isn't rewritten to `C:/Program Files/Git/api`), stripping `\r` when sourcing `.env`, and auto-detecting standalone vs. full mode.
- **How I verified it:**
  - Ran `up.sh`, `kill-node.sh app2`, `restore-node.sh app2`, and `down.sh` live in Git Bash.

### Phase 3 — Automated Test Suites: Test 3 & Test 1 (`78f1c71`, `2e1d557`)
- **Test 3 (`tests/lb-distribution/run.sh`) — Load Distribution:**
  - Command: `bash tests/lb-distribution/run.sh 300 10 /api/ping`
  - **Result:** `300/300` HTTP `200` in `1.56s` (`192.2 req/s`), `p50 = 39.6ms`, `p95 = 126.4ms`.
  - **Exact distribution:** `app1 = 100 (33.3%)`, `app2 = 100 (33.3%)`, `app3 = 100 (33.3%)`.
- **Test 1 (`tests/app-failure/run.sh`) — App-Node Failure & Recovery:**
  - Command: `bash tests/app-failure/run.sh app2 /api/ping`
  - **Result:**
    - Failure detected & `app2` marked `DOWN` in `10s`; recovery detected & `app2` marked `UP` in `8s`.
    - `baseline`: `5/5` HTTP `200` (`app1=2`, `app2=1`, `app3=2`).
    - `degraded`: `9/11` HTTP `200` (`2` errors during the `fall 2 @ 2s` detection window before HAProxy removed `app2`; remaining traffic served cleanly by `app1=4`, `app3=4`).
    - `recovered`: `14/14` HTTP `200` (`app1=6`, `app2=3`, `app3=5` — `app2` automatically rejoined rotation).

### Phase 4 — Full-Stack Integration (All 3 Members) (`e08a5e2`, `376bae9`)
- **What I did:**
  - Integrated Member 2's DB tier (`etcd`, `pg1`, `pg2`, `haproxy-db`, `pgbouncer`) and Member 3's App tier (`frontend`, `app1`..`app3`) into `docker-compose.yml` and tagged `v0.1`.
  - Fixed `frontend/Dockerfile` line 7 (`npm ci` → `npm install`) because `frontend/package-lock.json` was missing `yaml@2.9.1`.
- **How I verified it on the full 10-container stack (`bash scripts/up.sh --full`):**
  - **Network isolation check (from inside `app1`):** `pgbouncer:6432` → **REACHABLE** (`app-net`); `pg1:5432` → **TIMEOUT** (`db-net` isolated); `etcd:2379` → **TIMEOUT** (`db-net` isolated).
  - **Live endpoints:** `GET /`, `GET /api/ping`, `GET /api/products` (live PostgreSQL query), and `GET /api/topology` all returned `200 OK`.
  - **Test 3 on `/api/products` (`150` requests, concurrency `10`):** `150/150` HTTP `200` in `1.77s` (`84.8 req/s`, `p50=77.2ms`, `p95=472.2ms`), exact **`50 / 50 / 50` (`33.3%`)** split.
  - **Test 1 on `/api/products`:** `app2` marked `DOWN` in `10s`, restored `UP` in `7s`; `baseline` `6/6`, `degraded` `11/13` (2 errors during detection window), `recovered` `16/16`.

### Phase 5 — Architecture Diagram, LaTeX Report & Final Demo *(Final Presentation)*
- Review `docs/diagrams/topology.puml`, assemble `report/main.tex` + `report/sections/architecture.tex` + `report/sections/tests.tex` (with Member 2 and Member 3 sections), compile PDF, and run the live normal-mode & degraded-mode demo.

---

## 4. Detailed Code Explanation (File by File)

### 4.1 `haproxy/haproxy.cfg` (The Core Load Balancer)

```haproxy
global
    log stdout format raw local0
    maxconn 2048

defaults
    log     global
    mode    http
    option  httplog
    option  dontlognull
    option  forwardfor
    timeout connect 5s
    timeout client  30s
    timeout server  30s
    timeout check   3s
```
- **What it does:** Runs HAProxy in HTTP mode (`mode http`), logs to `stdout` so `docker logs` captures every request, forwards the real client IP via `X-Forwarded-For` (`option forwardfor`), and sets bounded timeouts (`5s` connect, `30s` client/server, `3s` health check) so dead connections fail fast.

```haproxy
resolvers docker_dns
    nameserver dns1 127.0.0.11:53
    resolve_retries 3
    timeout resolve 1s
    timeout retry   1s
    hold valid      10s
```
- **Why this is critical (great point for the teacher):** Docker assigns dynamic internal IPs to containers. When `kill-node.sh` kills `app2` and `restore-node.sh` restarts it, `app2` can get a new IP or be temporarily unresolvable. Pointing `resolvers docker_dns` to Docker's embedded DNS server (`127.0.0.11:53`) forces HAProxy to re-resolve container names dynamically every 10s instead of caching a stale IP forever.

```haproxy
frontend http_front
    bind *:80
    http-request set-header X-Forwarded-Proto http

    acl is_api path_beg /api
    use_backend api_servers if is_api

    default_backend frontend_servers
```
- **What it does:** Single public entry point on port `:80`. An ACL (`acl is_api path_beg /api`) inspects the URL path: anything starting with `/api` goes to `api_servers`; everything else (`/`, static assets, React routes) goes to `frontend_servers`.

```haproxy
backend frontend_servers
    balance roundrobin
    option httpchk GET /
    http-check expect status 200
    http-response set-header X-Backend-Tier frontend

    server frontend frontend:80 check inter 5s fall 2 rise 2 resolvers docker_dns init-addr libc,none
```
- **What it does:** Health-checks the Nginx+React container with `GET /` every `5s` (`fall 2` = 2 failures to mark DOWN, `rise 2` = 2 successes to mark UP). `init-addr libc,none` lets HAProxy start even if the `frontend` container isn't resolvable yet at boot time.

```haproxy
backend api_servers
    balance roundrobin
    option httpchk GET /health
    http-check expect status 200

    http-response set-header X-Backend-Server %s

    default-server inter 2s fall 2 rise 2
    server app1 app1:3000 check resolvers docker_dns init-addr libc,none
    server app2 app2:3000 check resolvers docker_dns init-addr libc,none
    server app3 app3:3000 check resolvers docker_dns init-addr libc,none
```
- **What it does:**
  - `balance roundrobin`: Distributes `/api` requests equally across `app1`, `app2`, `app3`. No sticky sessions are needed because authentication uses **stateless JWTs**.
  - `option httpchk GET /health` + `http-check expect status 200`: Active health check every `2s`. With `fall 2`, a crashed node is marked `DOWN` in ~4s (2 failed checks). With `rise 2`, a restarted node is marked `UP` after 2 consecutive `200` responses.
  - `http-response set-header X-Backend-Server %s`: Injects the serving backend's name (`app1`, `app2`, or `app3`) into the HTTP response header. This is how `restore-node.sh`, Test 3, and the live demo prove which replica handled each request.

```haproxy
listen stats
    bind *:8404
    mode http
    http-request redirect location /stats if { path / }
    stats enable
    stats uri /stats
    stats refresh 5s
    stats show-legends
    stats show-node
```
- **What it does:** Exposes HAProxy's built-in monitoring UI at `http://localhost:8404/stats` (auto-refreshing every 5s) and also serves machine-readable CSV at `/stats;csv`, which our scripts use to check `UP`/`DOWN` status.

---

### 4.2 `docker-compose.yml` (Networks & Service Layout)

```yaml
networks:
  frontend-net:
  app-net:
  db-net:
    internal: true   # Strictly isolated: only PgBouncer bridges app-net and db-net
```
- **Why 3 networks:**
  - `frontend-net`: Connects `haproxy` (#1), `frontend`, and `app1..app3`.
  - `app-net`: Connects `app1..app3` and `pgbouncer`.
  - `db-net` (`internal: true`): Connects `pgbouncer`, `haproxy-db`, `pg1`, `pg2`, and `etcd`. Setting `internal: true` blocks external routing and prevents `app1..app3` from talking directly to `pg1`, `pg2`, or `etcd`. Only `pgbouncer` sits on both `app-net` and `db-net`.

- **HAProxy service (Member 1 block, lines 61–77):**
  - Uses `haproxy:2.9-alpine`, exposes `${HAPROXY_HTTP_PORT:-80}:80` and `${HAPROXY_STATS_PORT:-8404}:8404`, mounts `./haproxy/haproxy.cfg` read-only (`:ro`), attaches **only** to `frontend-net`, and runs `haproxy -c` as its Docker healthcheck.
- **`restart: "no"` on `x-app-service` (line 53):**
  - Deliberately set to `"no"` so that when `kill-node.sh` runs `docker compose kill app2`, Docker does **not** immediately auto-restart `app2`—allowing HAProxy's health check failure and degraded-mode operation to be observed.

---

### 4.3 `docker-compose.standalone.yml` (Independent Testing Override)

- **Why it exists:** In a 3-person team, Member 1 shouldn't be blocked waiting for Member 2 and Member 3. Using Compose's override mechanism (`docker compose -f docker-compose.yml -f docker-compose.standalone.yml up -d`), this file replaces `frontend` with a minimal `nginx:alpine` container and `app1..app3` with inline `node:20-alpine` HTTP servers that respond `200` on `/health` and echo their `NODE_ID` on `/api/*`.

---

### 4.4 `.gitattributes`, `.gitignore`, `.env.example`

- **`.gitattributes`:** Forces `eol=lf` on `*.sh`, `*.yml`, `*.cfg`, `*.ini`, `*.sql`, `Dockerfile`. Without this, Windows Git checkouts add `\r` (`CRLF`), which causes `/usr/bin/env: 'bash\r': No such file or directory` inside Linux containers and breaks shell scripts.
- **`.gitignore`:** Keeps secrets (`.env`), heavy artifacts (`node_modules/`, `dist/`, `build/`), LaTeX temp files (`*.aux`, `*.pdf`, etc.), local DB volumes (`pgdata*/`, `etcd-data/`), and generated test logs (`tests/**/results/`) out of Git.
- **`.env.example`:** Documents all configurable variables (`HAPROXY_HTTP_PORT=80`, `HAPROXY_STATS_PORT=8404`, DB credentials, `JWT_SECRET`).

---

### 4.5 `scripts/_infra-common.sh` (Shared Helper Library)

- `export MSYS_NO_PATHCONV=1`: Essential on Windows Git Bash (MSYS2); without it, passing `/api/ping` or `/stats` to commands can be mangled into a Windows file path.
- `. <(tr -d '\r' < .env)`: Safely loads `.env` even if a developer edited it on Windows with CRLF endings.
- `use_standalone_override()` & `compose_cmd()`: Automatically checks if `app1` is defined in `docker-compose.yml`. Before Phase 4 integration, it automatically added `-f docker-compose.standalone.yml`; after Phase 4, it uses `docker-compose.yml` directly (or can be forced with `--standalone` / `--full`).
- `validate_app_node()`: Restricts target node arguments to `app1`, `app2`, or `app3`.
- `haproxy_server_status()`: Queries `http://localhost:${HAPROXY_STATS_PORT}/stats;csv` with `curl` and extracts column `$18` (status: `UP`, `DOWN`, `MAINT`) for the requested backend and server using `awk`.

---

### 4.6 `scripts/up.sh` & `scripts/down.sh`

- **`up.sh`:**
  1. Parses `--standalone`, `--full`, `--build`.
  2. Auto-creates `.env` from `.env.example` if missing.
  3. Runs `compose_cmd up -d` (with optional `--build`).
  4. Polls `http://localhost:80/` and `http://localhost:8404/stats` up to 30 times (1s interval) until both return HTTP `200`, then prints `compose_cmd ps` and the access URLs.
- **`down.sh`:**
  - Runs `compose_cmd down --remove-orphans` (and passes `--volumes` if `-v`/`--volumes` is given to wipe DB volumes when doing a clean reset).

---

### 4.7 `scripts/kill-node.sh` & `scripts/restore-node.sh`

- **`kill-node.sh [app1|app2|app3]`** (default `app2`):
  1. Prints the node's current HAProxy status.
  2. Runs `compose_cmd kill "$NODE"` (simulating a sudden crash, not a graceful shutdown).
  3. Polls `haproxy_server_status api_servers "$NODE"` every 1s (up to 25s) until HAProxy marks it `DOWN`, and prints the exact detection time in seconds.
- **`restore-node.sh [app1|app2|app3]`** (default `app2`):
  1. Runs `compose_cmd start "$NODE"`.
  2. Polls `haproxy_server_status api_servers "$NODE"` every 1s (up to 30s) until HAProxy marks it `UP`, and prints the recovery time.
  3. Sends 6 `curl -sI` requests to `/api/ping` and prints `X-Backend-Server` for each, proving the restored node is back in round-robin rotation.

---

### 4.8 `tests/lb-distribution/run.sh` (Test 3)

- **How it works:**
  1. Verifies HAProxy #1 is reachable at `http://localhost:80${API_PATH}`.
  2. Spins up an ephemeral `node:20-alpine` container (`--add-host=host.docker.internal:host-gateway`) running an inline async worker pool (`CONCURRENCY` parallel workers, `TOTAL_REQUESTS` total requests).
  3. Each worker fetches `DOCKER_TARGET_URL`, reads the `x-backend-server` response header, measures latency with `performance.now()`, and tallies `ok` vs `fail`.
  4. Computes `req/s`, `p50`, `p95`, and percentage share per backend (`app1`, `app2`, `app3`).
  5. Fetches `:8404/stats;csv` and saves both the summary `.log` and `.csv` into `tests/lb-distribution/results/`.

---

### 4.9 `tests/app-failure/run.sh` (Test 1)

- **How it works:**
  1. Starts a background `probe_loop` function that sends a `GET` request every `0.3s` (`--max-time 2`), logging `phase,timestamp,http_code,backend_server` into `requests-<timestamp>.csv`.
  2. **Phase 1 (`baseline`, 4s):** All 3 nodes `UP`.
  3. **Phase 2 (`degraded`):** Calls `scripts/kill-node.sh "$NODE"`, waits for HAProxy to mark it `DOWN`, then keeps probing for 5s.
  4. **Phase 3 (`recovered`):** Calls `scripts/restore-node.sh "$NODE"`, waits for HAProxy to mark it `UP`, then keeps probing for 4s.
  5. Stops the probe loop (via `trap cleanup EXIT` / removing `PHASE_FILE`) and runs an `awk` summary grouping total requests, HTTP `200` count, error count, and per-backend counts by phase.

---

### 4.10 `frontend/Dockerfile` (Phase 4 Integration Fix)

- During Phase 4 integration, `docker compose build frontend` failed because `frontend/package-lock.json` was missing `yaml@2.9.1`, causing `npm ci` to abort. Changing line 7 from `RUN npm ci` to `RUN npm install` unblocked the multi-stage React + Nginx build.

---

## 5. Likely Teacher Questions & Strong Answers

1. **Why did you choose `roundrobin` instead of `leastconn` or sticky sessions (`cookie` / `source`)?**
   - Our Express replicas are completely **stateless**: authentication uses **JWT** tokens sent by the client on every request, and all persistent state (users, products, cart/orders) lives in PostgreSQL. Therefore, no sticky sessions are needed, and `roundrobin` gives an exact `33.3% / 33.3% / 33.3%` split across identical replicas.
2. **Why did Test 1 have 2 failed requests during the `degraded` phase?**
   - `kill-node.sh` uses `docker kill` (an abrupt crash, not a graceful drain). Because HAProxy checks `/health` every `2s` with `fall 2`, there is an unavoidable detection window (up to ~4s) where HAProxy still considers `app2` healthy and forwards 1–2 requests to it before marking it `DOWN`. Once marked `DOWN`, zero requests fail and `app1`/`app3` handle 100% of traffic.
3. **Why is `db-net` marked `internal: true`?**
   - Defense in depth: containers on `db-net` (`pg1`, `pg2`, `etcd`, `haproxy-db`) have no external internet route and cannot be reached directly from `frontend-net` or `app-net`. Only `pgbouncer` bridges `app-net` and `db-net`, which we verified live from `app1` (`pgbouncer:6432` reachable, `pg1:5432` and `etcd:2379` timed out).
4. **What are the Single Points of Failure (SPOFs) in this architecture?**
   - As documented in `docs/PROJECT_PLAN.md`: **HAProxy #1**, **HAProxy #2**, **PgBouncer**, and the single **`etcd`** node are SPOFs. In production, HAProxy/PgBouncer would be deployed as active-passive pairs with **Keepalived (VRRP)** floating VIPs, and `etcd` would run as a 3- or 5-node Raft cluster.

---

## 6. Live Demo Commands (Ready to Run in Front of the Teacher)

```bash
# 1. Start the full 10-container stack and open stats dashboard
bash scripts/up.sh --full
# Open in browser: http://localhost/ and http://localhost:8404/stats

# 2. Prove network isolation (app1 cannot reach pg1 directly, only pgbouncer)
docker compose exec app1 node -e "const net=require('net'); for (const [h,p] of [['pgbouncer',6432],['pg1',5432]]) { const s=net.connect(p,h,()=>console.log(h,'REACHABLE')); s.setTimeout(2000,()=>console.log(h,'TIMEOUT')); s.on('error',e=>console.log(h,e.code)); }"

# 3. Run Test 3: Load distribution across app1, app2, app3
bash tests/lb-distribution/run.sh 150 10 /api/products

# 4. Run Test 1: Kill app2, watch HAProxy mark it DOWN, then restore it
bash tests/app-failure/run.sh app2 /api/products

# 5. Clean teardown
bash scripts/down.sh
```
