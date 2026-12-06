#!/usr/bin/env bash
# Test 2: Database Primary Failover & Recovery Test
# Wraps scripts/db-status.sh and scripts/failover-db.sh and saves a timestamped report.
# Usage: bash tests/db-failover/run.sh
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/../../scripts/_infra-common.sh"

RESULTS_DIR="$SCRIPT_DIR/results"
mkdir -p "$RESULTS_DIR"
STAMP="$(date +%Y%m%d-%H%M%S)"
REPORT_FILE="$RESULTS_DIR/db-failover-${STAMP}.log"

{
  echo "=== Test 2: Database Primary Failover ==="
  echo "Timestamp : $(date -Iseconds)"
  echo ""
  echo "--- Pre-Failover Cluster Status ---"
  bash "$REPO_ROOT/scripts/db-status.sh"
  echo ""
  echo "--- Executing Failover ---"
  bash "$REPO_ROOT/scripts/failover-db.sh"
  echo ""
  echo "--- Post-Failover Cluster Status ---"
  bash "$REPO_ROOT/scripts/db-status.sh"
} 2>&1 | tee "$REPORT_FILE"

echo ""
echo "Saved report : $REPORT_FILE"
