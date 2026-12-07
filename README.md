# Distributed Online Shopping Platform: Project Plan

**Module:** Systems & Network Administration (M1-RSE), University of Algiers 1  
**Stack:** Docker + Compose · HAProxy · React · Node.js/Express · PostgreSQL + Patroni (etcd) · PgBouncer · JWT · Git · LaTeX + PlantUML

---
## Team Number : 11
## 1. Team split

### Member 1: Ouarezki Hamza -Infrastructure, load balancing and monitoring
**Branch:** `infra`

**Tasks**
- Design the Docker Compose layout and the three networks (`frontend-net`, `app-net`, `db-net`).
- Configure HAProxy #1 (public entry point): `/` goes to the frontend, `/api` goes to the app servers. Choose the balancing algorithm and set up health checks that remove dead nodes.
- Enable the HAProxy stats page (`:8404`).
- Write the scripts: `up.sh`, `down.sh`, `kill-node.sh`, `restore-node.sh`.
- Test 1: app server failure. Test 3: request distribution under normal load.
- Draw the topology diagram. Write the report sections on infrastructure and load balancer.
- Set up the Git repo, assemble the final report, record the demo.

**Tools:** Docker, Docker Compose, HAProxy, Apache Bench / wrk, PlantUML, LaTeX, Git.

### Member 2: Messaouali Abdelhadi - Database tier (replication and failover)
**Branch:** `database`

**Tasks**
- PostgreSQL schema (`users`, `products`, `orders`, `order_items`) with constraints (`CHECK (stock >= 0)`, unique idempotency key) and seed data.
- Patroni cluster: `pg1` + `pg2` coordinated by `etcd`, with streaming replication.
- HAProxy #2: port `5000` goes to the primary, port `5001` goes to the replica, using Patroni's REST health checks (`/primary`, `/replica`).
- PgBouncer in front of HAProxy #2, so the app has a single DB endpoint.
- Failover procedure and scripts (kill the primary, observe the promotion, rejoin the old primary).
- Test 2: primary DB failure. Test 4: consistency and durability of orders and stock before and after failover.
- Report sections on replication, failover strategy and DB configuration. Draw the replication/ER diagram.

**Tools:** PostgreSQL, Patroni, etcd, PgBouncer, HAProxy, psql, Docker Compose, PlantUML, LaTeX, Git.

### Member 3: Meziti Aymene Rayan - Application tier (backend and frontend)
**Branch:** `app`

**Tasks**
- Express API:
  - `POST /api/login` (JWT)
  - `GET /api/products`
  - cart endpoints
  - `POST /api/orders`
  - `GET /api/orders` (the user's orders)
  - `GET /api/admin/overview` (all orders and remaining stock)
  - `GET /health` (for HAProxy)
- Order integrity: one DB transaction with `SELECT ... FOR UPDATE`, stock cannot go negative, and an `Idempotency-Key` header against duplicate submissions.
- DB retry/reconnect logic so the API survives a primary failover.
- React frontend: login, catalogue, cart, my orders, stock view. Served by Nginx (stateless).
- Dockerfiles for `frontend` and `backend`.
- Concurrency tests: simultaneous orders on the last item, double submit.
- Report sections on application logic and API. Draw the sequence diagrams.

**Tools:** Node.js, Express, `pg`, `jsonwebtoken`, React (Vite), Nginx, Docker, JMeter or Locust, PlantUML, LaTeX, Git.

### Shared
- Integration session once all three tiers run together.
- Each member writes their own LaTeX report section. Member 1 assembles the report.
- Final demo (normal mode and degraded mode) by all three.

---

## 2. Architecture diagram (PlantUML)
![Network Topology](docs/diagrams/diagramm.png)
Saved in the repo as `docs/diagrams/topology.puml`.

```plantuml
@startuml
title Distributed Online Shopping Platform: Network Topology
skinparam componentStyle rectangle
skinparam shadowing false

actor "Client\n(Browser)" as client

package "frontend-net" {
  component "HAProxy #1\nLoad Balancer\n:80 (stats :8404)\nhealth checks" as lb
  component "Frontend\nNginx + React\n(stateless)" as fe
}

package "app-net" {
  component "App Server 1\nNode/Express :3000" as app1
  component "App Server 2\nNode/Express :3000" as app2
  component "App Server 3\nNode/Express :3000" as app3
  component "PgBouncer\n:6432" as pgb
}

package "db-net" {
  component "HAProxy #2\nDB router\n:5000 primary\n:5001 replica" as dbh
  database "pg1\nPatroni + PostgreSQL" as pg1
  database "pg2\nPatroni + PostgreSQL" as pg2
  component "etcd\n(Patroni DCS)" as etcd
}

client --> lb : HTTP :80
lb --> fe : "/"
lb --> app1 : "/api (round-robin\n+ GET /health)"
lb --> app2
lb --> app3
app1 --> pgb
app2 --> pgb
app3 --> pgb
pgb --> dbh : single DB endpoint
dbh --> pg1 : checks :8008/primary
dbh --> pg2 : checks :8008/primary
pg1 <--> pg2 : streaming\nreplication
pg1 --> etcd : leader lock
pg2 --> etcd : leader lock

note bottom of dbh
  Only the node answering 200 on /primary receives writes.
  After a failure, Patroni promotes the replica and HAProxy switches.
end note
@enduml
```

### Ports and networks

| Component | Network(s) | Port |
|---|---|---|
| HAProxy #1 | `frontend-net` (+ host) | `80`, `8404` (stats) |
| Frontend (Nginx) | `frontend-net` | `80` (internal) |
| App servers x3 | `frontend-net`, `app-net` | `3000` |
| PgBouncer | `app-net`, `db-net` | `6432` |
| HAProxy #2 | `db-net` | `5000` (primary), `5001` (replica) |
| `pg1`, `pg2` (Patroni) | `db-net` | `5432` (PostgreSQL), `8008` (REST) |
| `etcd` | `db-net` | `2379` |

**Design notes to justify in the report:**
- The DB network is isolated: only PgBouncer can reach it from the app side.
- JWT keeps the app servers stateless, so no sticky sessions are needed.
- Known single points of failure to discuss: HAProxy #1, HAProxy #2, PgBouncer, and a single `etcd` node. These can be removed with replicas/keepalived or an `etcd` cluster, which is out of scope here.

---

## 3. Repository skeleton

```text
online-shopping-ha/
├── README.md
├── .gitignore
├── .env.example
├── docker-compose.yml
│
├── haproxy/                    # Member 1
│   └── haproxy.cfg             # public LB: frontend + /api backends, stats
│
├── frontend/                   # Member 3
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── package.json
│   └── src/
│       ├── App.jsx
│       ├── api.js
│       └── pages/              # Login, Catalogue, Cart, Orders, Stock
│
├── backend/                    # Member 3
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       ├── server.js
│       ├── db.js               # pool + retry/reconnect
│       ├── middleware/auth.js
│       └── routes/             # auth, products, cart, orders, admin, health
│
├── db/                         # Member 2
│   ├── patroni/                # patroni1.yml, patroni2.yml, Dockerfile
│   ├── haproxy-db/             # haproxy-db.cfg
│   ├── pgbouncer/              # pgbouncer.ini, userlist.txt
│   └── init/                   # schema.sql, seed.sql
│
├── scripts/
│   ├── up.sh                   # Member 1
│   ├── down.sh                 # Member 1
│   ├── kill-node.sh            # Member 1
│   ├── restore-node.sh         # Member 1
│   ├── failover-db.sh          # Member 2
│   └── check-consistency.sh    # Member 2
│
├── tests/
│   ├── lb-distribution/        # Member 1: ab / wrk scripts
│   ├── app-failure/            # Member 1
│   ├── db-failover/            # Member 2
│   ├── consistency/            # Member 2
│   └── concurrency/            # Member 3: JMeter / Locust
│
├── docs/
│   └── diagrams/               # topology.puml, sequence.puml, replication.puml
│
└── report/
    ├── main.tex                # Member 1 assembles
    ├── sections/
    │   ├── architecture.tex    # Member 1
    │   ├── database.tex        # Member 2
    │   ├── application.tex     # Member 3
    │   └── tests.tex           # all
    └── figures/
```

**Git workflow:** `main` is protected by convention. Work on `infra`, `database`, and `app`, merge into `main` through pull requests, and tag the first working integration as `v0.1`.

---

## 4. Suggested timeline

| Phase | Goal |
|---|---|
| 1 | Repo and skeleton, agree on the topology diagram |
| 2 | Each tier standalone: LB + frontend stub, Patroni cluster, API against a single Postgres |
| 3 | Integration: full compose stack, API through PgBouncer and HAProxy #2 |
| 4 | The four test scenarios, collect evidence (screenshots, logs, stats page) |
| 5 | Report, slides/demo recording, final review |

## Getting Started

1. **Clone the repository**
   ```bash
   git clone https://github.com/SNA-PROJECT-2027/Online-Shopping-ha.git
   cd Online-Shopping-ha
   ```
2. **Create a local environment file**
   ```bash
   cp .env.example .env
   # Edit .env and replace the placeholder secrets (e.g., passwords, JWT secret) with values suitable for your environment.
   ```
3. **Start the infrastructure** (full stack or Member 1 stub)
   ```bash
   # Full stack (Member 1‑3)
   docker compose up -d --build

   # Member 1 only (uses the stub override)
   docker compose -f docker-compose.yml -f docker-compose.standalone.yml up -d --build
   ```
4. **Verify it works**
   - Open `http://localhost` – you should see the frontend stub page.
   - Open `http://localhost:8404/stats` – HAProxy stats page should list all back‑ends as **UP**.
   - Run `./scripts/up.sh` and `./scripts/kill-node.sh app2` / `./scripts/restore-node.sh app2` to test failure handling.
5. **Shutdown**
   ```bash
   docker compose down
   ```

> **Note:** `.env` is listed in `.gitignore` and must never be committed. The repository already enforces LF line endings for all `*.sh`, `*.yml`, and other config files via `.gitattributes`.
