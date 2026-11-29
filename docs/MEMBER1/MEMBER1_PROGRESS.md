# Member 1 — Project Roadmap, Progress & Checklist

**Role:** Infrastructure, Load Balancing & Monitoring  
**Module:** Systems & Network Administration (M1-RSE), University of Algiers 1  
**Working Branch:** `dev/Ouarezki-hamza` (synced with `main`)  
**Changelog:** [INFRA_CHANGELOG.md](INFRA_CHANGELOG.md)

---

## Overall Progress

| Phase | Scope | Status | Phase Doc | Key Commit(s) |
|---|---|---|---|---|
| **Phase 1** | Repo hygiene, 3-network Compose, HAProxy #1, standalone stubs | **Completed & Live-Verified** | [phase-1-infra.md](phases/phase-1-infra.md) | `2c60f3c`, `79d6a2c` |
| **Phase 2** | Lifecycle & failover scripts (`up.sh`, `down.sh`, `kill-node.sh`, `restore-node.sh`) | **Completed & Live-Verified** | [phase-2-scripts.md](phase-2-scripts.md) | `bcc5b87` |
| **Phase 3** | Automated Test 3 (`lb-distribution`) & Test 1 (`app-failure`) | **Completed & Live-Verified** | [phase-3-tests.md](phase-3-tests.md) | — |
| **Phase 4** | Full-stack integration (Member 2 DB + Member 3 App + `v0.1` tag) | **Completed & Live-Verified** | [phase-4-integration.md](phase-4-integration.md) | `e08a5e2` |
| **Phase 5** | Topology diagram, LaTeX report (`main.tex`, `architecture.tex`, `tests.tex`) & demo | **Not Started** | `docs/phases/phase-5-report.md` *(planned)* | — |

---

## Phase 1 — Core Compose, Network Isolation & HAProxy #1
- [x] Sync `dev/Ouarezki-hamza` with `origin/main`
- [x] Update [.gitignore](../.gitignore) (`.env`, LaTeX artifacts, test outputs, Docker volumes)
- [x] Add [.gitattributes](../.gitattributes) (enforce LF endings aligned with Member 2)
- [x] Update [.env.example](../.env.example) (HAProxy ports + Member 2 DB & JWT variables)
- [x] Configure [docker-compose.yml](../docker-compose.yml) (`frontend-net`, `app-net`, internal `db-net`, `haproxy` service, member blocks)
- [x] Configure [haproxy/haproxy.cfg](../haproxy/haproxy.cfg) (`:80` routing `/` and `/api`, `roundrobin`, `GET /health`, Docker DNS `127.0.0.11:53`, `X-Backend-Server`, `:8404/stats`)
- [x] Create [docker-compose.standalone.yml](../docker-compose.standalone.yml) (`nginx:alpine` + 3 `node:20-alpine` stubs)
- [x] Validate Compose syntax (`docker compose ... config --quiet`) and `haproxy -c`
- [x] Verify live on Docker Desktop (`GET /` 200, 6x `GET /api/ping` rotating `app1`/`app2`/`app3`, `:8404/stats` 200)
- [x] Document in [phase-1-infra.md](phases/phase-1-infra.md), [INFRA_CHANGELOG.md](INFRA_CHANGELOG.md), and push to `main`

---

## Phase 2 — Lifecycle & Node Failover Scripts (`scripts/`)
- [x] Create [scripts/_infra-common.sh](../scripts/_infra-common.sh) (`MSYS_NO_PATHCONV=1`, CRLF-safe `.env` loader, standalone/full auto-detection, HAProxy CSV stats helper)
- [x] Create [scripts/up.sh](../scripts/up.sh) (startup, readiness checks, prints URLs)
- [x] Create [scripts/down.sh](../scripts/down.sh) (safe teardown & optional `--volumes`)
- [x] Create [scripts/kill-node.sh](../scripts/kill-node.sh) (crash simulation + HAProxy `DOWN` verification)
- [x] Create [scripts/restore-node.sh](../scripts/restore-node.sh) (restart + HAProxy `UP` & routing verification)
- [x] Enforce LF line endings and Git executable permission (`100755`)
- [x] Document in [phase-2-scripts.md](phases/phase-2-scripts.md), [INFRA_CHANGELOG.md](INFRA_CHANGELOG.md), and push to `main`
- [x] Run live script test in Git Bash (`bash scripts/up.sh`, `bash scripts/kill-node.sh app2`, `bash scripts/restore-node.sh app2`, `bash scripts/down.sh`)

---

## Phase 3 — Automated Test Suites (`tests/`)
- [x] **Test 3 (`tests/lb-distribution/`):** Automated concurrent load-distribution script (`tests/lb-distribution/run.sh`) hitting `/api/ping` via HAProxy #1
- [x] **Test 3 Evidence:** 300/300 HTTP 200 in 1.56s (`192.2 req/s`), exact `100/100/100` (`33.3%`) split across `app1`/`app2`/`app3`, `:8404/stats;csv` captured
- [x] **Test 1 (`tests/app-failure/`):** Automated script (`tests/app-failure/run.sh`) sending continuous `/api/ping` requests while invoking `kill-node.sh` and `restore-node.sh`
- [x] **Test 1 Evidence:** Baseline `5/5` 200; Degraded `9/11` 200 (2 errors in `fall 2 @ 2s` detection window, `app1`/`app3` served); Recovered `14/14` 200 with `app2` back in rotation
- [x] Document results in [phase-3-tests.md](phase-3-tests.md), update [INFRA_CHANGELOG.md](INFRA_CHANGELOG.md), and commit

---

## Phase 4 — Full-Stack Integration (All 3 Members)
- [x] Merge Member 2 (`db/`: Patroni `pg1`/`pg2`, `etcd`, `haproxy-db`, `pgbouncer`) into `docker-compose.yml`
- [x] Merge Member 3 (`frontend/`, `backend/`: React/Nginx + 3 Express replicas) into `docker-compose.yml`
- [x] Verify strict network isolation (`app1..app3` cannot reach `db-net` directly; only `pgbouncer` bridges `app-net` and `db-net`)
- [x] Verify end-to-end startup with `bash scripts/up.sh --full`
- [x] Re-run Test 1 and Test 3 against the full integrated stack (including real `/health` and `/api/products` routes)
- [x] Document integration in [phase-4-integration.md](phase-4-integration.md), update [INFRA_CHANGELOG.md](INFRA_CHANGELOG.md), and tag `v0.1`

---

## Phase 5 — Architecture Diagram, LaTeX Report & Final Demo
- [ ] Review/update [docs/diagrams/topology.puml](diagrams/topology.puml) and export updated diagram figure into `report/figures/`
- [ ] Write [report/main.tex](../report/main.tex) (title page, structure, packages, bibliography/includes)
- [ ] Write `report/sections/architecture.tex` covering:
  - [ ] Three-network isolation (`frontend-net`, `app-net`, internal `db-net`)
  - [ ] HAProxy #1 design, `roundrobin` justification (stateless JWT), and active health checks
  - [ ] Known Single Points of Failure (HAProxy #1, HAProxy #2, PgBouncer, single `etcd`) & mitigation paths
- [ ] Assemble Member 2 (`database.tex`) and Member 3 (`application.tex`) sections + Member 1 results in `report/sections/tests.tex`
- [ ] Compile `report/main.tex` to PDF cleanly with zero errors
- [ ] Capture normal-mode & degraded-mode demo evidence/recording
- [ ] Document final review in `docs/phases/phase-5-report.md` and update [INFRA_CHANGELOG.md](INFRA_CHANGELOG.md)

---

> **Maintenance Rule:** Update this checklist, [INFRA_CHANGELOG.md](INFRA_CHANGELOG.md), and the active `docs/phases/phase-*.md` file on every change and commit.
