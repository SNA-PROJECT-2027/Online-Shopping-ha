#!/usr/bin/env bash
# Start the Distributed Online Shopping Platform stack and print access URLs.
# Usage: ./scripts/up.sh [--standalone | --full] [--build]

. "$(dirname "$0")/_infra-common.sh"

BUILD_FLAG=""
for arg in "$@"; do
  case "$arg" in
    --standalone) INFRA_MODE="standalone" ;;
    --full)       INFRA_MODE="full" ;;
    --build)      BUILD_FLAG="--build" ;;
    -h|--help)
      echo "Usage: $0 [--standalone | --full] [--build]"
      exit 0
      ;;
    *)
      echo "ERROR: Unknown option '$arg'." >&2
      echo "Usage: $0 [--standalone | --full] [--build]" >&2
      exit 1
      ;;
  esac
done

if [ ! -f .env ] && [ -f .env.example ]; then
  cp .env.example .env
  echo "[up] Created .env from .env.example (update secrets before production use)."
fi

if use_standalone_override; then
  echo "[up] Mode: standalone (using docker-compose.yml + docker-compose.standalone.yml stubs)"
else
  echo "[up] Mode: full stack (using docker-compose.yml)"
fi

if [ -n "$BUILD_FLAG" ]; then
  compose_cmd up -d "$BUILD_FLAG"
else
  compose_cmd up -d
fi

echo "[up] Waiting for HAProxy #1 (:80 and :${HAPROXY_STATS_PORT}/stats)..."
ready=""
for _ in $(seq 1 30); do
  fe_code=$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:${HAPROXY_HTTP_PORT}/" 2>/dev/null || true)
  st_code=$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:${HAPROXY_STATS_PORT}/stats" 2>/dev/null || true)
  if [ "$fe_code" = "200" ] && [ "$st_code" = "200" ]; then
    ready=1
    break
  fi
  sleep 1
done

echo
compose_cmd ps
echo
if [ -n "$ready" ]; then
  echo "[up] Stack is UP and ready:"
else
  echo "[up] Containers started (some backends may still be warming up):"
fi
echo "  - Application (HAProxy #1) : http://localhost:${HAPROXY_HTTP_PORT}/"
echo "  - API Entrypoint           : http://localhost:${HAPROXY_HTTP_PORT}/api/ping"
echo "  - HAProxy Stats Dashboard  : http://localhost:${HAPROXY_STATS_PORT}/stats"
