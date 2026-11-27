# Infrastructure Changelog (Member 1)

Running log of all infrastructure, load balancing, scripting, testing, and documentation changes on `dev/Ouarezki-hamza`.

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
