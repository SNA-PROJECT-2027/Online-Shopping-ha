#!/usr/bin/env bash
# Show the Patroni cluster (leader/replica, lag) and what HAProxy-DB sees.
set -euo pipefail
. "$(dirname "$0")/_db-common.sh"

runner=$(find_runner) || { echo "No Postgres node is running."; exit 1; }
echo "== Patroni cluster (asked via $runner) =="
docker compose exec -T "$runner" patronictl -c /etc/patroni.yml list
echo
echo "== Current leader per /primary check: $(find_leader || true) =="
echo
echo "== HAProxy-DB backend states (UP = receives traffic) =="
printf '%-18s %-5s %s\n' LISTENER NODE STATUS
docker compose exec -T haproxy-db wget -qO- "http://127.0.0.1:8405/;csv" \
  | awk -F, '$2 ~ /^pg[12]$/ {printf "%-18s %-5s %s\n", $1, $2, $18}' || true
