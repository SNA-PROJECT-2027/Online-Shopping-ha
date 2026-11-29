const express = require("express");
const { queryRead, queryWrite, withTransaction } = require("../config/db");
const { authenticate } = require("../middleware/auth");
const { serializeCartItem } = require("../utils/serializers");

const router = express.Router();

async function fetchUserCart(userId, runner = queryRead) {
  const { rows } = await runner(
    `SELECT c.id, c.product_id, c.size, c.color, c.quantity,
            p.slug, p.name, p.subtitle, p.image, p.colors, p.price, p.price_cents, p.stock
     FROM cart_items c
     JOIN products p ON p.id = c.product_id
     WHERE c.user_id = $1
     ORDER BY c.created_at ASC, c.id ASC`,
    [userId]
  );

  const items = rows.map(serializeCartItem);
  const subtotal = Number(
    items.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2)
  );
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  return { items, subtotal, itemCount };
}

router.use(authenticate);

router.get("/", async (req, res, next) => {
  try {
    const cart = await fetchUserCart(req.user.sub, queryRead);
    res.json(cart);
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const productId = parseInt(req.body.productId, 10);
    const quantity = Math.max(parseInt(req.body.quantity || "1", 10) || 1, 1);
    const size = String(req.body.size || "M").trim();
    const color = String(req.body.color || "Default").trim();

    if (Number.isNaN(productId)) {
      return res.status(400).json({ error: "Valid productId is required." });
    }

    const prodRes = await queryRead("SELECT id, stock FROM products WHERE id = $1", [productId]);
    if (!prodRes.rows[0]) {
      return res.status(404).json({ error: "Product not found." });
    }
    if (prodRes.rows[0].stock < quantity) {
      return res.status(400).json({ error: "Insufficient stock available." });
    }

    await queryWrite(
      `INSERT INTO cart_items (user_id, product_id, size, color, quantity)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (user_id, product_id, size, color)
       DO UPDATE SET
         quantity = LEAST(cart_items.quantity + EXCLUDED.quantity, $6),
         updated_at = NOW()`,
      [req.user.sub, productId, size, color, quantity, prodRes.rows[0].stock]
    );

    const cart = await fetchUserCart(req.user.sub, queryWrite);
    return res.status(201).json(cart);
  } catch (err) {
    return next(err);
  }
});

router.post("/sync", async (req, res, next) => {
  try {
    const incoming = Array.isArray(req.body.items) ? req.body.items : [];
    await withTransaction(async (client) => {
      for (const item of incoming) {
        const productId = parseInt(item.productId || item.id, 10);
        const quantity = Math.max(parseInt(item.quantity || item.qty || "1", 10) || 1, 1);
        const size = String(item.size || "M").trim();
        const color = String(item.color || "Default").trim();

        if (Number.isNaN(productId)) continue;
        const prod = await client.query("SELECT id, stock FROM products WHERE id = $1", [
          productId,
        ]);
        if (!prod.rows[0] || prod.rows[0].stock <= 0) continue;

        await client.query(
          `INSERT INTO cart_items (user_id, product_id, size, color, quantity)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (user_id, product_id, size, color)
           DO UPDATE SET
             quantity = LEAST(cart_items.quantity + EXCLUDED.quantity, $6),
             updated_at = NOW()`,
          [
            req.user.sub,
            productId,
            size,
            color,
            Math.min(quantity, prod.rows[0].stock),
            prod.rows[0].stock,
          ]
        );
      }
    });

    const cart = await fetchUserCart(req.user.sub, queryWrite);
    return res.json(cart);
  } catch (err) {
    return next(err);
  }
});

router.put("/:itemId", async (req, res, next) => {
  try {
    const itemId = parseInt(req.params.itemId, 10);
    const quantity = parseInt(req.body.quantity, 10);
    if (Number.isNaN(itemId) || Number.isNaN(quantity)) {
      return res.status(400).json({ error: "Valid itemId and quantity are required." });
    }

    if (quantity <= 0) {
      await queryWrite("DELETE FROM cart_items WHERE id = $1 AND user_id = $2", [
        itemId,
        req.user.sub,
      ]);
    } else {
      const check = await queryRead(
        `SELECT p.stock
         FROM cart_items c
         JOIN products p ON p.id = c.product_id
         WHERE c.id = $1 AND c.user_id = $2`,
        [itemId, req.user.sub]
      );
      if (!check.rows[0]) {
        return res.status(404).json({ error: "Cart item not found." });
      }
      const clampedQty = Math.min(quantity, Math.max(check.rows[0].stock, 1));
      await queryWrite(
        `UPDATE cart_items SET quantity = $1, updated_at = NOW()
         WHERE id = $2 AND user_id = $3`,
        [clampedQty, itemId, req.user.sub]
      );
    }

    const cart = await fetchUserCart(req.user.sub, queryWrite);
    return res.json(cart);
  } catch (err) {
    return next(err);
  }
});

router.delete("/:itemId", async (req, res, next) => {
  try {
    const itemId = parseInt(req.params.itemId, 10);
    if (Number.isNaN(itemId)) {
      return res.status(400).json({ error: "Invalid itemId." });
    }
    await queryWrite("DELETE FROM cart_items WHERE id = $1 AND user_id = $2", [
      itemId,
      req.user.sub,
    ]);
    const cart = await fetchUserCart(req.user.sub, queryWrite);
    return res.json(cart);
  } catch (err) {
    return next(err);
  }
});

router.delete("/", async (req, res, next) => {
  try {
    await queryWrite("DELETE FROM cart_items WHERE user_id = $1", [req.user.sub]);
    return res.json({ items: [], subtotal: 0, itemCount: 0 });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
