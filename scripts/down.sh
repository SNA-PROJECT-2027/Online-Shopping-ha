#!/usr/bin/env bash
# Stop and remove stack containers and networks safely.
# Usage: ./scripts/down.sh [--volumes|-v] [--standalone|--full]

. "$(dirname "$0")/_infra-common.sh"

VOLUMES_FLAG=""
for arg in "$@"; do
  case "$arg" in
    -v|--volumes) VOLUMES_FLAG="--volumes" ;;
    --standalone) INFRA_MODE="standalone" ;;
    --full)       INFRA_MODE="full" ;;
    -h|--help)
      echo "Usage: $0 [--volumes|-v] [--standalone|--full]"
      exit 0
      ;;
    *)
      echo "ERROR: Unknown option '$arg'." >&2
      echo "Usage: $0 [--volumes|-v] [--standalone|--full]" >&2
      exit 1
      ;;
  esac
done

echo "[down] Stopping containers..."
if [ -n "$VOLUMES_FLAG" ]; then
  compose_cmd down "$VOLUMES_FLAG" --remove-orphans
else
  compose_cmd down --remove-orphans
fi
echo "[down] Stack stopped cleanly."
