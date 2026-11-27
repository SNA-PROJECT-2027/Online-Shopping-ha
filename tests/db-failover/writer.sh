#!/bin/bash
# Order writer. Runs INSIDE a Postgres container. Places 1-unit orders through PgBouncer
# until /tmp/stop-<run> exists. If a request fails (e.g. during failover) it RETRIES THE SAME
# idempotency key until it gets an answer, exactly like a well-behaved client.
# usage: writer.sh <worker-id> <run-id> "<product ids>"
# prints one line per order:  key|status|attempts|seconds
w="$1"; run="$2"; read -r -a prods <<< "$3"
DB_HOST="${DB_HOST:-pgbouncer}"; DB_PORT="${DB_PORT:-6432}"
export PGCONNECT_TIMEOUT=5
n=0
while [ ! -e "/tmp/stop-$run" ]; do
  n=$((n + 1))
  key="$run-w$w-$n"
  user=$((1 + RANDOM % 2))
  prod="${prods[$((RANDOM % ${#prods[@]}))]}"
  t0=$(date +%s.%N); attempts=0; status=""
  limit=$(( $(date +%s) + 120 ))
  while [ -z "$status" ]; do
    attempts=$((attempts + 1))
    if out=$(timeout 20 psql -h "$DB_HOST" -p "$DB_PORT" -U "$APP_DB_USER" -d "$APP_DB_NAME" -Atq \
              -c "SELECT place_order($user,'$key',$prod,1)" </dev/null 2>/dev/null) && [ -n "$out" ]; then
      status="$out"
    elif [ "$(date +%s)" -ge "$limit" ]; then
      status="GAVEUP"
    else
      sleep 0.5
    fi
  done
  t1=$(date +%s.%N)
  echo "$key|$status|$attempts|$(awk -v a="$t0" -v b="$t1" 'BEGIN{printf "%.2f", b-a}')"
  sleep 0.2
done
