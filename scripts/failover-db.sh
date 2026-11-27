#!/usr/bin/env bash
# Failover test: kill the current primary, time the promotion of the replica,
# then prove that writes still work through PgBouncer.
set -euo pipefail
. "$(dirname "$0")/_db-common.sh"

leader=$(find_leader)
[ -n "$leader" ] || { echo "No primary found. Is the cluster up? (docker compose up -d)"; exit 1; }
other=""
for n in $NODES; do if [ "$n" != "$leader" ]; then other="$n"; fi; done

echo "[1] Current primary: $leader   replica: $other"
echo "[2] Writing a marker row through PgBouncer before the failure..."
app_psql "$other" -Atc "CREATE TABLE IF NOT EXISTS failover_log(id serial PRIMARY KEY, note text, at timestamptz DEFAULT now());
INSERT INTO failover_log(note) VALUES ('before failover (primary=$leader)') RETURNING id;"

echo "[3] Killing $leader (simulated crash)..."
start=$(date +%s)
docker compose kill "$leader" >/dev/null

echo "[4] Waiting for Patroni to promote $other..."
new=""
for _ in $(seq 1 90); do
  code=$(docker compose exec -T "$other" curl -s -o /dev/null -w '%{http_code}' http://localhost:8008/primary 2>/dev/null || true)
  if [ "$code" = "200" ]; then new="$other"; break; fi
  sleep 1
done
[ -n "$new" ] || { echo "FAILED: no new primary after 90 s"; exit 1; }
echo "    New primary: $new, promoted after $(( $(date +%s) - start )) s"

echo "[5] Waiting for PgBouncer/HAProxy to route writes to the new primary..."
ok=""
for _ in $(seq 1 60); do
  if app_psql "$new" -Atc "INSERT INTO failover_log(note) VALUES ('after failover (primary=$new)') RETURNING id;" >/dev/null 2>&1; then ok=1; break; fi
  sleep 1
done
[ -n "$ok" ] || { echo "FAILED: writes did not resume"; exit 1; }
echo "    Writes resumed after $(( $(date +%s) - start )) s total"

echo "[6] Marker rows (the 'before' row must have survived):"
app_psql "$new" -c "SELECT id, note, at FROM failover_log ORDER BY id;"
echo
echo "Done. Bring the old primary back as a replica with:  docker compose start $leader"
echo "Then run:  scripts/db-status.sh   and   scripts/check-consistency.sh"
