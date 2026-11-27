#!/usr/bin/env bash
# Remove everything the failover-with-orders test created (orders whose key starts with TEST,
# and the TEST-* products). Leaves real demo data untouched.
set -euo pipefail
. "$(dirname "$0")/../../scripts/_db-common.sh"
runner=$(find_runner) || { echo "No Postgres node is running."; exit 1; }
app_psql "$runner" -c "
BEGIN;
DELETE FROM orders   WHERE idempotency_key LIKE 'TEST%';
DELETE FROM products WHERE name LIKE 'TEST-%';
COMMIT;"
echo "Test data removed."
