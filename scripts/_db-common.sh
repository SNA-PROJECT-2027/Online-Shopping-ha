# Shared helpers for the DB scripts (sourced, not executed).
cd "$(dirname "${BASH_SOURCE[0]}")/.."

# Load .env if present (strip Windows CR characters).
if [ -f .env ]; then set -a; . <(tr -d '\r' < .env); set +a; fi
APP_DB_NAME="${APP_DB_NAME:-shopdb}"
APP_DB_USER="${APP_DB_USER:-shop_app}"
APP_DB_PASSWORD="${APP_DB_PASSWORD:-shop_app_pw}"
NODES="pg1 pg2"

# Fail loudly if Docker cannot see the project (typical cause: WSL bash instead of Git Bash).
export MSYS_NO_PATHCONV=1
if ! docker compose ps >/dev/null 2>&1; then
  echo "ERROR: 'docker compose' cannot see this project from this shell." >&2
  echo "Run the script from the repo root with Git Bash (not WSL bash)." >&2
  exit 1
fi

# Which node currently answers 200 on Patroni's /primary endpoint? (empty if none)
find_leader() {
  for n in $NODES; do
    code=$(docker compose exec -T "$n" curl -s -o /dev/null -w '%{http_code}' http://localhost:8008/primary 2>/dev/null || true)
    if [ "$code" = "200" ]; then echo "$n"; return 0; fi
  done
  return 0
}

# Run psql against the app database THROUGH PgBouncer -> HAProxy -> current primary.
# Runs inside a running Postgres container (they are on the same Docker network as pgbouncer).
app_psql() {
  local runner="$1"; shift
  docker compose exec -T -e PGPASSWORD="$APP_DB_PASSWORD" "$runner" \
    psql -h pgbouncer -p 6432 -U "$APP_DB_USER" -d "$APP_DB_NAME" "$@"
}

# First node that is up (used to run client commands).
find_runner() {
  for n in $NODES; do
    if docker compose exec -T "$n" true >/dev/null 2>&1; then echo "$n"; return 0; fi
  done
  return 1
}
