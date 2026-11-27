-- Test helper: the same order logic the API will use, as a single transactional function.
-- Idempotent: placing the same (user, key) twice returns 'DUPLICATE' instead of a second order.
CREATE OR REPLACE FUNCTION place_order(p_user int, p_key text, p_product int, p_qty int)
RETURNS text LANGUAGE plpgsql AS $$
DECLARE s int; pr int; oid bigint;
BEGIN
  IF EXISTS (SELECT 1 FROM orders WHERE user_id = p_user AND idempotency_key = p_key) THEN
    RETURN 'DUPLICATE';
  END IF;
  SELECT stock, price_cents INTO s, pr FROM products WHERE id = p_product FOR UPDATE;  -- row lock
  IF s IS NULL OR s < p_qty THEN RETURN 'OUT_OF_STOCK'; END IF;
  UPDATE products SET stock = stock - p_qty WHERE id = p_product;
  INSERT INTO orders (user_id, idempotency_key, total_cents)
       VALUES (p_user, p_key, pr * p_qty) RETURNING id INTO oid;
  INSERT INTO order_items (order_id, product_id, quantity, unit_price_cents)
       VALUES (oid, p_product, p_qty, pr);
  RETURN 'OK';
EXCEPTION WHEN unique_violation THEN
  RETURN 'DUPLICATE';   -- a concurrent retry with the same key won the race
END $$;
