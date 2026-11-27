# Shared helper functions for Member 1 infrastructure scripts (sourced, not executed).
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

# Prevent Git Bash (MSYS2) on Windows from rewriting URL paths like /api or /stats.
export MSYS_NO_PATHCONV=1

# Load .env safely if present (strip Windows CR characters).
if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  . <(tr -d '\r' < .env)
  set +a
fi

HAPROXY_HTTP_PORT="${HAPROXY_HTTP_PORT:-80}"
HAPROXY_STATS_PORT="${HAPROXY_STATS_PORT:-8404}"
INFRA_MODE="${INFRA_MODE:-auto}"

if ! command -v docker >/dev/null 2>&1 || ! docker compose version >/dev/null 2>&1; then
  echo "ERROR: 'docker compose' is unavailable in this shell." >&2
  echo "On Windows, run this script with Git Bash while Docker Desktop is running." >&2
  exit 1
fi

# Determine whether to include docker-compose.standalone.yml.
# Detect which compose command is available. Prefer the newer "docker compose" sub‑command;
# if it is missing, fall back to the legacy "docker‑compose" binary.
if command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
  COMPOSE_TYPE="new"
elif command -v docker-compose >/dev/null 2>&1; then
  COMPOSE_TYPE="legacy"
else
  echo "ERROR: Neither 'docker compose' nor 'docker-compose' is available. Install Docker Desktop with Compose V2 enabled." >&2
  exit 1
fi

# Helper that forwards to the appropriate command
compose_cmd() {
  if [[ "$COMPOSE_TYPE" == "new" ]]; then
    docker compose "$@"
  else
    docker-compose "$@"
  fi
}
# Detect which compose command is available. Prefer the newer "docker compose" sub‑command;
# if it is missing, fall back to the legacy "docker-compose" binary.
if command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
  COMPOSE_CMD="docker compose"
elif command -v docker-compose >/dev/null 2>&1; then
  COMPOSE_CMD="docker-compose"
else
  echo "ERROR: Neither 'docker compose' nor 'docker-compose' is available. Install Docker Desktop with Compose V2 enabled." >&2
  exit 1
fi
use_standalone_override() {
  case "$INFRA_MODE" in
    standalone) return 0 ;;
    full)       return 1 ;;
    auto)
      if [ ! -f docker-compose.standalone.yml ]; then
        return 1
      fi
      # Use standalone stubs until Member 3 adds app1 to docker-compose.yml.
      if docker compose -f docker-compose.yml config --services 2>/dev/null | grep -qx "app1"; then
        return 1
      fi
      return 0
      ;;
    *)
      echo "ERROR: Invalid INFRA_MODE='$INFRA_MODE' (expected auto|standalone|full)." >&2
      exit 1
      ;;
  esac
}

compose_cmd() {
  $COMPOSE_CMD "$@"
}
  if use_standalone_override; then
    docker compose -f docker-compose.yml -f docker-compose.standalone.yml "$@"
  else
    docker compose -f docker-compose.yml "$@"
  fi
}

validate_app_node() {
  local node="${1:-app2}"
  case "$node" in
    app1|app2|app3) echo "$node" ;;
    *)
      echo "ERROR: Invalid node '$node'. Expected one of: app1, app2, app3." >&2
      exit 1
      ;;
  esac
}

# Print the current HAProxy status (UP / DOWN / MAINT / ...) for a backend server.
haproxy_server_status() {
  local backend="$1"
  local server="$2"
  curl -sf "http://localhost:${HAPROXY_STATS_PORT}/stats;csv" 2>/dev/null \
    | awk -F',' -v b="$backend" -v s="$server" '$1 == b && $2 == s { print $18; exit }'
}
