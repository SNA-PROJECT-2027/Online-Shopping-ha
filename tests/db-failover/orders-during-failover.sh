#!/usr/bin/env bash
# Test 4: durability and consistency of orders across a primary failure.
#   1. N workers place orders continuously through PgBouncer.
#   2. After PRE seconds the current primary is killed.
#   3. Writers keep going (retrying the same idempotency key) for POST more seconds.
#   4. The old primary is restarted; the script then checks:
#        - every order the client saw acknowledged exists in the database  (no lost order)
#        - no idempotency key was stored twice                             (no duplicate order)
#        - stock/total invariants hold (scripts/check-consistency.sh)
# Run with Git Bash from the repo root:  bash tests/db-failover/orders-during-failover.sh
# Options (env): WORKERS=4  PRE_SECONDS=10  POST_SECONDS=20
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
. "$HERE/../../scripts/_db-common.sh"

WORKERS="${WORKERS:-4}"; PRE="${PRE_SECONDS:-10}"; POST="${POST_SECONDS:-20}"
run="TEST$(date +%H%M%S)"
out="$HERE/results/$run"; mkdir -p "$out"
exec > >(tee "$out/summary.txt") 2>&1

leader=$(find_leader)
[ -n "$leader" ] || { echo "No primary found. Is the cluster up?"; exit 1; }
runner=""; for n in $NODES; do if [ "$n" != "$leader" ]; then runner="$n"; fi; done
echo "== Test 4: orders during failover  (run $run) =="
echo "primary: $leader   client container: $runner   workers: $WORKERS"

echo "[1] Creating the order function and 3 TEST products with 5000 units each..."
app_psql "$runner" -q -f - < "$HERE/place_order.sql" >/dev/null
ids=$(app_psql "$runner" -Atq -v run="$run" <<'SQL' | tr -d '\r' | grep -E '^[0-9]+$' | tr '\n' ' ' || true
INSERT INTO products (name, description, price_cents, stock, initial_stock) VALUES
  ('TEST-' || :'run' || '-A', 'failover test', 1000, 5000, 5000),
  ('TEST-' || :'run' || '-B', 'failover test', 2500, 5000, 5000),
  ('TEST-' || :'run' || '-C', 'failover test', 4000, 5000, 5000)
RETURNING id;
SQL
)
ids="${ids% }"
[ -n "$ids" ] || { echo "Could not create test products."; exit 1; }
echo "    test product ids: $ids"

echo "[2] Starting $WORKERS order writers inside $runner..."
docker compose exec -T "$runner" sh -c 'cat > /tmp/writer.sh' < "$HERE/writer.sh"
pids=""
for i in $(seq 1 "$WORKERS"); do
  docker compose exec -T -e PGPASSWORD="$APP_DB_PASSWORD" -e APP_DB_USER="$APP_DB_USER" -e APP_DB_NAME="$APP_DB_NAME" \
    "$runner" bash /tmp/writer.sh "$i" "$run" "$ids" > "$out/w$i.log" &
  pids="$pids $!"
done

echo "[3] Normal operation for $PRE s..."
sleep "$PRE"
echo "[4] KILLING the primary ($leader) now..."
t_kill=$(date +%s)
docker compose kill "$leader" >/dev/null

echo "[5] Waiting for the replica to be promoted..."
for _ in $(seq 1 90); do
  code=$(docker compose exec -T "$runner" curl -s -o /dev/null -w '%{http_code}' http://localhost:8008/primary 2>/dev/null || true)
  [ "$code" = "200" ] && break
  sleep 1
done
echo "    $runner is the new primary, $(( $(date +%s) - t_kill )) s after the kill"
echo "[6] Writers keep going for $POST s more..."
sleep "$POST"

echo "[7] Stopping writers..."
docker compose exec -T "$runner" touch "/tmp/stop-$run"
for p in $pids; do wait "$p" || true; done

echo "[8] Restarting the old primary ($leader) as a replica..."
docker compose start "$leader" >/dev/null
for _ in $(seq 1 120); do
  code=$(docker compose exec -T "$leader" curl -s -o /dev/null -w '%{http_code}' http://localhost:8008/replica 2>/dev/null || true)
  [ "$code" = "200" ] && break
  sleep 2
done
echo "    $leader is back (replica endpoint answered ${code:-none})"

echo
echo "== Analysis =="
cat "$out"/w*.log | tr -d '\r' | grep '|' > "$out/all.log" || true
total=$(wc -l < "$out/all.log" | tr -d ' ')
ok=$(awk -F'|' '$2=="OK"' "$out/all.log" | wc -l | tr -d ' ')
dupl=$(awk -F'|' '$2=="DUPLICATE"' "$out/all.log" | wc -l | tr -d ' ')
oos=$(awk -F'|' '$2=="OUT_OF_STOCK"' "$out/all.log" | wc -l | tr -d ' ')
gave=$(awk -F'|' '$2=="GAVEUP"' "$out/all.log" | wc -l | tr -d ' ')
retried=$(awk -F'|' '$3>1' "$out/all.log" | wc -l | tr -d ' ')
maxlat=$(awk -F'|' '{if ($4+0>m) m=$4+0} END{printf "%.2f", m}' "$out/all.log")

awk -F'|' '$2=="OK" || $2=="DUPLICATE" {print $1}' "$out/all.log" | LC_ALL=C sort > "$out/acked.keys"
app_psql "$runner" -Atq -c "SELECT idempotency_key FROM orders WHERE idempotency_key LIKE '$run-%'" \
  | tr -d '\r' | LC_ALL=C sort > "$out/db.keys"
lost=$(LC_ALL=C comm -23 "$out/acked.keys" "$out/db.keys" | wc -l | tr -d ' ')
unacked=$(LC_ALL=C comm -13 "$out/acked.keys" "$out/db.keys" | wc -l | tr -d ' ')
dbrows=$(wc -l < "$out/db.keys" | tr -d ' ')
dups=$(app_psql "$runner" -Atq -c "SELECT count(*) FROM (SELECT user_id, idempotency_key FROM orders WHERE idempotency_key LIKE '$run-%' GROUP BY 1,2 HAVING count(*) > 1) x" | tr -d '\r')

printf '%-52s %s\n' "orders attempted by the clients"                         "$total"
printf '%-52s %s\n' "  confirmed on first answer (OK)"                         "$ok"
printf '%-52s %s\n' "  confirmed after a retry that found it already stored"   "$dupl   <- ack lost in the crash, idempotency key prevented a 2nd order"
printf '%-52s %s\n' "  out of stock"                                           "$oos"
printf '%-52s %s\n' "  gave up after 120 s"                                    "$gave"
printf '%-52s %s\n' "orders that needed more than one attempt"                 "$retried"
printf '%-52s %s\n' "slowest order (seconds, includes the failover)"           "$maxlat"
printf '%-52s %s\n' "orders stored in the database for this run"               "$dbrows"
printf '%-52s %s\n' "ACKNOWLEDGED ORDERS MISSING FROM THE DATABASE"            "$lost"
printf '%-52s %s\n' "orders stored but never acknowledged to a client"         "$unacked"
printf '%-52s %s\n' "DUPLICATE idempotency keys in the database"               "$dups"
echo

fail=0
[ "$lost" = "0" ] || { echo "FAIL: $lost acknowledged order(s) were lost"; fail=1; }
[ "$dups" = "0" ] || { echo "FAIL: duplicate orders stored"; fail=1; }
[ "$gave" = "0" ] || { echo "FAIL: $gave order(s) never succeeded"; fail=1; }
echo "== Consistency check =="
bash "$HERE/../../scripts/check-consistency.sh" || fail=1
echo
if [ "$fail" = 0 ]; then echo "TEST 4 RESULT: PASS: no lost orders, no duplicates, data consistent"; else echo "TEST 4 RESULT: FAIL"; fi
echo "Evidence saved in: tests/db-failover/results/$run/   (remove test data with: bash tests/db-failover/cleanup-test-data.sh)"
exit "$fail"
