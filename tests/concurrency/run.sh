#!/usr/bin/env bash
# Test 5: Order Concurrency & Idempotency Test via HAProxy #1
# Verifies:
#   1. Duplicate submissions with the same Idempotency-Key create only 1 order.
#   2. Simultaneous orders for the same remaining stock never oversell (stock >= 0).
# Usage: bash tests/concurrency/run.sh [parallel_requests]
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/../../scripts/_infra-common.sh"

PARALLEL="${1:-6}"
RESULTS_DIR="$SCRIPT_DIR/results"
mkdir -p "$RESULTS_DIR"
STAMP="$(date +%Y%m%d-%H%M%S)"
REPORT_FILE="$RESULTS_DIR/concurrency-${STAMP}.log"

TARGET_URL="http://localhost:${HAPROXY_HTTP_PORT}/api"
DOCKER_API_URL="http://host.docker.internal:${HAPROXY_HTTP_PORT}/api"

if ! curl -sf "${TARGET_URL}/ping" >/dev/null 2>&1; then
  echo "ERROR: HAProxy #1 is not reachable at ${TARGET_URL}/ping. Run 'bash scripts/up.sh --full' first." >&2
  exit 1
fi

{
  echo "=== Test 5: Order Concurrency & Idempotency ==="
  echo "Target    : $TARGET_URL"
  echo "Parallel  : $PARALLEL"
  echo "Timestamp : $(date -Iseconds)"
  echo ""

  docker run --rm --add-host=host.docker.internal:host-gateway node:20-alpine node -e "
const api = '${DOCKER_API_URL}';
const parallel = ${PARALLEL};

async function req(path, opts = {}) {
  const res = await fetch(api + path, opts);
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch {}
  return { status: res.status, ok: res.ok, data };
}

async function main() {
  const email = 'conc-' + Date.now() + '@test.local';
  const reg = await req('/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName: 'Concurrency Tester', email, password: 'Password123!' }),
  });
  if (!reg.ok || !reg.data?.token) {
    throw new Error('Failed to register test user: ' + reg.status + ' ' + JSON.stringify(reg.data));
  }
  const token = reg.data.token;

  const list = await req('/products');
  const prod = (list.data?.items || []).find(p => p.stock >= 2);
  if (!prod) throw new Error('No product with stock >= 2 available.');

  console.log('Target product: id=' + prod.id + ' slug=' + prod.slug + ' initial_stock=' + prod.stock);

  // 1. Idempotency test: same Idempotency-Key sent concurrently
  const idemKey = 'idem-' + Date.now();
  const idemPayload = JSON.stringify({
    items: [{ productId: prod.id, quantity: 1, size: prod.sizes?.[0] || 'M', color: prod.colors?.[0]?.name || 'Default' }],
    shippingAddress: { fullName: 'Concurrency Tester', address: '1 Rue Didouche', city: 'Algiers', postalCode: '16000', country: 'Algeria' },
    paymentMethod: 'card',
  });
  const idemResults = await Promise.all(
    Array.from({ length: parallel }, () =>
      req('/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token, 'Idempotency-Key': idemKey },
        body: idemPayload,
      })
    )
  );
  const idemOrderIds = new Set(idemResults.filter(r => r.data?.order?.id || r.data?.id).map(r => r.data?.order?.id || r.data?.id));
  console.log('[1] Idempotency (' + parallel + 'x same key): statuses=' + idemResults.map(r => r.status).join(',') + ' unique_orders=' + idemOrderIds.size);
  if (idemOrderIds.size !== 1) throw new Error('Idempotency failed: expected 1 unique order, got ' + idemOrderIds.size);

  // 2. Oversell race test: parallel orders each requesting ALL remaining stock
  const afterIdem = await req('/products/' + prod.id);
  const rem = afterIdem.data?.product?.stock ?? afterIdem.data?.stock;
  console.log('[2] Remaining stock after idempotency test: ' + rem);

  const raceResults = await Promise.all(
    Array.from({ length: parallel }, (_, i) =>
      req('/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + token,
          'Idempotency-Key': 'race-' + Date.now() + '-' + i,
        },
        body: JSON.stringify({
          items: [{ productId: prod.id, quantity: rem, size: prod.sizes?.[0] || 'M', color: prod.colors?.[0]?.name || 'Default' }],
          shippingAddress: { fullName: 'Concurrency Tester', address: '1 Rue Didouche', city: 'Algiers', postalCode: '16000', country: 'Algeria' },
          paymentMethod: 'card',
        }),
      })
    )
  );
  const created = raceResults.filter(r => r.status === 201).length;
  const rejected = raceResults.filter(r => r.status === 400 || r.status === 409).length;
  const afterRace = await req('/products/' + prod.id);
  const finalStock = afterRace.data?.product?.stock ?? afterRace.data?.stock;

  console.log('[3] Oversell race (' + parallel + 'x qty=' + rem + '): created=' + created + ' rejected=' + rejected + ' final_stock=' + finalStock);
  if (created !== 1 || finalStock !== 0) {
    throw new Error('Concurrency check failed: expected created=1 and finalStock=0, got created=' + created + ' finalStock=' + finalStock);
  }
  console.log('RESULT: PASS (idempotency + SELECT FOR UPDATE stock lock verified)');
}

main().catch(e => { console.error('FAIL:', e.message); process.exit(1); });
"
} 2>&1 | tee "$REPORT_FILE"

echo ""
echo "Saved report : $REPORT_FILE"
