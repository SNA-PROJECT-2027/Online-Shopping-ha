#!/usr/bin/env bash
# Verify the invariants that must hold before and after any failover.
set -euo pipefail
. "$(dirname "$0")/_db-common.sh"

runner=$(find_runner) || { echo "No Postgres node is running."; exit 1; }

result=$(app_psql "$runner" -At -F '|' <<'SQL'
SELECT 'negative_stock',
       count(*) FROM products WHERE stock < 0
UNION ALL
SELECT 'stock_vs_orders_mismatch',
       count(*) FROM products p
       LEFT JOIN (SELECT product_id, sum(quantity) AS sold FROM order_items GROUP BY product_id) s
              ON s.product_id = p.id
       WHERE p.stock + COALESCE(s.sold, 0) <> p.initial_stock
UNION ALL
SELECT 'order_total_mismatch',
       count(*) FROM orders o
       JOIN (SELECT order_id, sum(quantity * unit_price_cents) AS t FROM order_items GROUP BY order_id) i
         ON i.order_id = o.id
       WHERE o.total_cents <> i.t
UNION ALL
SELECT 'orders_without_items',
       count(*) FROM orders o WHERE NOT EXISTS (SELECT 1 FROM order_items i WHERE i.order_id = o.id);
SQL
)

fail=0
echo "check                       violations"
echo "--------------------------  ----------"
while IFS='|' read -r name n; do
  printf '%-26s  %s\n' "$name" "$n"
  [ "$n" = "0" ] || fail=1
done <<< "$result"

echo
app_psql "$runner" -c "SELECT (SELECT count(*) FROM orders) AS orders, (SELECT coalesce(sum(quantity),0) FROM order_items) AS items_sold, (SELECT sum(stock) FROM products) AS stock_left;"

if [ "$fail" = 0 ]; then echo "RESULT: PASS: data is consistent"; else echo "RESULT: FAIL: see violations above"; exit 1; fi
