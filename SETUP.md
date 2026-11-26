# Distributed Online Shopping Platform

M1-RSE, Systems & Network Administration, University of Algiers 1.
Highly available 3-tier shopping platform: HAProxy, React, Node/Express, PostgreSQL + Patroni, PgBouncer, Docker Compose.

See `docs/PROJECT_PLAN.md` for the team split and architecture, and `docs/diagrams/topology.puml` for the topology.

## Layout
| Folder | Owner |
|---|---|
| `haproxy/`, `scripts/up|down|kill-node|restore-node`, `tests/lb-distribution`, `tests/app-failure` | Member 1 (infra) |
| `db/`, `scripts/failover-db`, `scripts/check-consistency`, `tests/db-failover`, `tests/consistency` | Member 2 (database) |
| `frontend/`, `backend/`, `tests/concurrency` | Member 3 (app) |
| `report/`, `docs/` | everyone (Member 1 assembles) |

## Git workflow
- Branches: `infra`, `database`, `app`. Merge into `main` through pull requests.
- Tag the first working integration as `v0.1`.

## Run (once services exist)
```
cp .env.example .env
docker compose up -d --build
```
