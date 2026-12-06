#!/usr/bin/env bash
# Test 4: Database Consistency & Durability Check
# Wraps scripts/check-consistency.sh and scripts/db-status.sh and saves a timestamped report.
# Usage: bash tests/consistency/run.sh
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/../../scripts/_infra-common.sh"

RESULTS_DIR="$SCRIPT_DIR/results"
mkdir -p "$RESULTS_DIR"
STAMP="$(date +%Y%m%d-%H%M%S)"
REPORT_FILE="$RESULTS_DIR/consistency-${STAMP}.log"

{
  echo "=== Test 4: Database Consistency & Durability ==="
  echo "Timestamp : $(date -Iseconds)"
  echo ""
  echo "--- Cluster Status ---"
  bash "$REPO_ROOT/scripts/db-status.sh"
  echo ""
  echo "--- Consistency Invariants ---"
  bash "$REPO_ROOT/scripts/check-consistency.sh"
} 2>&1 | tee "$REPORT_FILE"

echo ""
echo "Saved report : $REPORT_FILE"
