# Database tier (Member 2)

```
app servers -> PgBouncer :6432 -> HAProxy-DB :5000 (primary) / :5001 (replica) -> pg1 / pg2 (Patroni) <-> etcd
```

| Piece | What it does |
|---|---|
| `patroni/` | PostgreSQL 16 + Patroni image. `patroni.yml` is shared, per-node values come from env vars in `docker-compose.yml`. `post_bootstrap.sh` creates the app role/database and loads `init/schema.sql` + `init/seed.sql` once, on the first node. |
| etcd | Holds the leader lock. If the primary stops renewing it (TTL 20 s), Patroni promotes the replica. |
| `haproxy-db/` | Asks Patroni's REST API (`/primary`, `/replica`) which node is which, and routes only to the right one. `on-marked-down shutdown-sessions` cuts connections to a dead primary at once. |
| `pgbouncer/` | One stable DB endpoint for the apps. Use database `shopdb` (read/write) or `shopdb_ro` (replica, read-only). |
| `init/` | Schema and demo data. Tables: users, products, cart_items, orders, order_items. |

Design choices to defend in the report
- `synchronous_mode: true`: a commit is acknowledged only after the replica has it, so a failover loses no committed order (cost: slightly slower writes).
- `CHECK (stock >= 0)` and `UNIQUE (user_id, idempotency_key)` enforce integrity in the database itself, whatever the app does.
- `use_pg_rewind: true`: the old primary rejoins as a replica without a full re-clone.
- The cart is stored in the database so the app servers stay stateless.
- The DB network is `internal: true`: nothing outside Docker can reach Postgres directly. Only PgBouncer is published (6432).

Demo logins (seed): `alice / alice123`, `bob / bob123`, `admin / admin123`.

## Run it

```powershell
copy .env.example .env        # optional, defaults work for a demo
docker compose up -d --build
```

First start: image build takes a few minutes. Wait about 30 s, then:

```powershell
docker compose exec pg1 patronictl -c /etc/patroni.yml list
```

Expected: one `Leader` and one `Sync Standby`, both `running`, lag 0.

The scripts are bash scripts. Run them with **Git Bash**, from the repo root. From PowerShell, `bash` may start WSL instead, which does not see the containers; use this form:

```powershell
& "C:\Program Files\Git\bin\bash.exe" scripts/db-status.sh
```

```bash
bash scripts/db-status.sh           # cluster + HAProxy view
bash scripts/check-consistency.sh   # invariants (expect PASS)
bash scripts/failover-db.sh         # kill the primary, time the failover, prove writes resume
docker compose start pg1            # (or whichever node was killed) bring it back as replica
bash scripts/db-status.sh
bash scripts/check-consistency.sh   # must still PASS after failover
```

### Manual version (PowerShell, no bash needed)

```powershell
docker compose exec pg1 patronictl -c /etc/patroni.yml list     # who is leader?
docker compose kill pg1                                         # crash the leader (use the real leader name)
docker compose exec pg2 patronictl -c /etc/patroni.yml list     # repeat until pg2 is Leader (~20-30 s)
docker compose exec -e PGPASSWORD=shop_app_pw pg2 psql -h pgbouncer -p 6432 -U shop_app -d shopdb -c "select pg_is_in_recovery()"   # f = writable primary
docker compose start pg1                                        # old primary rejoins as replica
```

### Handy checks

```powershell
# HAProxy-DB stats (which backend is UP on :5000 / :5001)
docker compose exec haproxy-db wget -qO- "http://localhost:8405/;csv"
# Connect from your PC (DBeaver/pgAdmin): host localhost, port 6432, db shopdb, user shop_app, password shop_app_pw
```

## Evidence to capture for the report (Tests 2 and 4)
1. `patronictl list` before the failure, right after, and after the old node rejoins.
2. Output of `failover-db.sh` (promotion time, writes resumed, "before failover" row survived).
3. `check-consistency.sh` output before and after (all zeros, PASS).
4. HAProxy-DB stats showing the backend switch.

## Troubleshooting
- **Reset everything** (also deletes data): `docker compose down -v`
- **A node loops on start:** `docker compose logs pg1`. If the data volume is from an earlier failed attempt, reset as above.
- **`bad interpreter` / `\r` errors:** a file got Windows line endings. `.gitattributes` forces LF, but files copied before it existed may need `git add --renormalize .`, then rebuild with `docker compose build --no-cache`.
- **Docker Desktop:** use the WSL2 backend and give it at least 4 GB RAM.
