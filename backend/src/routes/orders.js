const crypto = require("crypto");
const express = require("express");
const env = require("../config/env");
const { queryRead, queryWrite, withTransaction } = require("../config/db");
const { authenticate, requireAdmin } = require("../middleware/auth");
const { resolveVariantImage, serializeOrder } = require("../utils/serializers");

const router = express.Router();

router.use(authenticate);

function generateOrderNumber() {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `XIV-${ts}-${rand}`;
}

async function fetchOrderWithItems(runner, userId, idempotencyKey) {
  const existing = await runner.query(
    "SELECT * FROM orders WHERE user_id = $1 AND idempotency_key = $2",
    [userId, idempotencyKey]
  );
  if (!existing.rows[0]) return null;
  const itemsRes = await runner.query(
    "SELECT * FROM order_items WHERE order_id = $1 ORDER BY id ASC",
    [existing.rows[0].id]
  );
  return serializeOrder(existing.rows[0], itemsRes.rows);
}

function mergeOrderItems(rawItems) {
  const merged = new Map();
  for (const item of rawItems) {
    const productId = parseInt(item.productId || item.product_id, 10);
    if (Number.isNaN(productId)) continue;
    const quantity = Math.max(parseInt(item.quantity || item.qty || "1", 10) || 1, 1);
    const size = String(item.size || "M").trim();
    const color = String(item.color || "Default").trim();
    const key = `${productId}::${size}::${color}`;
    if (merged.has(key)) {
      merged.get(key).quantity += quantity;
    } else {
      merged.set(key, { productId, size, color, quantity });
    }
  }
  return [...merged.values()];
}

router.post("/", async (req, res, next) => {
  try {
    const rawIdempotencyKey =
      req.get("Idempotency-Key") || req.body.idempotencyKey || "";
    const idempotencyKey = String(rawIdempotencyKey).trim() || `auto-${crypto.randomUUID()}`;
    const paymentMethod = String(req.body.paymentMethod || "card");

    let shippingAddress = req.body.shippingAddress;
    if (shippingAddress !== undefined) {
      if (
        !shippingAddress ||
        !shippingAddress.fullName ||
        !shippingAddress.street ||
        !shippingAddress.city
      ) {
        return res.status(400).json({
          error: "Shipping fullName, street, and city are required to place an order.",
        });
      }
    } else {
      const userRes = await queryRead(
        "SELECT full_name, shipping_address FROM users WHERE id = $1",
        [req.user.sub]
      );
      const saved = userRes.rows[0]?.shipping_address || {};
      shippingAddress = {
        fullName: saved.fullName || userRes.rows[0]?.full_name || req.user.fullName || "Customer",
        street: saved.street || "Default Address",
        city: saved.city || "Algiers",
        postalCode: saved.postalCode || "",
        country: saved.country || "Algeria",
        phone: saved.phone || "",
      };
    }

    let result;
    try {
      result = await withTransaction(async (client) => {
        const existingOrder = await fetchOrderWithItems(client, req.user.sub, idempotencyKey);
        if (existingOrder) {
          return { order: existingOrder, idempotentReplay: true };
        }

        let requestedItems = Array.isArray(req.body.items) ? req.body.items : null;
        let orderedFromCart = false;

        if (!requestedItems || requestedItems.length === 0) {
          const cartRes = await client.query(
            `SELECT product_id, size, color, quantity
             FROM cart_items
             WHERE user_id = $1`,
            [req.user.sub]
          );
          requestedItems = cartRes.rows;
          orderedFromCart = true;
        }

        const normalizedItems = mergeOrderItems(requestedItems || []);
        if (normalizedItems.length === 0) {
          const err = new Error("Your cart is empty.");
          err.status = 400;
          throw err;
        }

        const productIds = [...new Set(normalizedItems.map((i) => i.productId))];

        // Lock product rows on primary DB in deterministic order to prevent deadlocks & overselling
        const productsRes = await client.query(
          `SELECT id, name, image, colors, price, price_cents, stock
           FROM products
           WHERE id = ANY($1::int[])
           ORDER BY id ASC
           FOR UPDATE`,
          [productIds]
        );

        const productMap = new Map(productsRes.rows.map((p) => [p.id, p]));
        const lineItems = [];
        let totalCents = 0;

        for (const reqItem of normalizedItems) {
          const prod = productMap.get(reqItem.productId);
          if (!prod) {
            const err = new Error(`Product #${reqItem.productId} no longer exists.`);
            err.status = 404;
            throw err;
          }
          if (prod.stock < reqItem.quantity) {
            const err = new Error(
              `Insufficient stock for "${prod.name}" (${prod.stock} left).`
            );
            err.status = 409;
            throw err;
          }

          prod.stock -= reqItem.quantity;
          const unitPriceCents =
            Number(prod.price_cents) > 0
              ? Number(prod.price_cents)
              : Math.round(Number(prod.price || 0) * 100);
          const unitPrice = Number((unitPriceCents / 100).toFixed(2));
          totalCents += unitPriceCents * reqItem.quantity;

          lineItems.push({
            productId: reqItem.productId,
            productName: prod.name,
            productImage: resolveVariantImage(prod.colors, reqItem.color, prod.image),
            size: reqItem.size,
            color: reqItem.color,
            unitPrice,
            unitPriceCents,
            quantity: reqItem.quantity,
          });
        }

        const settingsRes = await client.query(
          "SELECT value FROM site_settings WHERE key = 'storefront'"
        );
        const storefrontCfg = settingsRes.rows[0]?.value || {};
        const freeThreshold = Number(storefrontCfg.freeShippingThreshold ?? 180);
        const standardCost = Number(storefrontCfg.standardShippingCost ?? 12);

        const subtotal = Number((totalCents / 100).toFixed(2));
        const shippingCost = subtotal >= freeThreshold ? 0 : standardCost;
        const total = Number((subtotal + shippingCost).toFixed(2));
        const orderNumber = generateOrderNumber();

        const orderRes = await client.query(
          `INSERT INTO orders (
            order_number, user_id, idempotency_key, status,
            subtotal, shipping_cost, total, total_cents,
            shipping_address, payment_method, handled_by_server
          ) VALUES ($1, $2, $3, 'confirmed', $4, $5, $6, $7, $8::jsonb, $9, $10)
          RETURNING *`,
          [
            orderNumber,
            req.user.sub,
            idempotencyKey,
            subtotal,
            shippingCost,
            total,
            totalCents,
            JSON.stringify(shippingAddress),
            paymentMethod,
            env.SERVER_ID,
          ]
        );

        const orderRow = orderRes.rows[0];
        const insertedItems = [];

        for (const line of lineItems) {
          const itemRes = await client.query(
            `INSERT INTO order_items (
              order_id, product_id, product_name, product_image,
              size, color, unit_price, unit_price_cents, quantity
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            RETURNING *`,
            [
              orderRow.id,
              line.productId,
              line.productName,
              line.productImage,
              line.size,
              line.color,
              line.unitPrice,
              line.unitPriceCents,
              line.quantity,
            ]
          );
          insertedItems.push(itemRes.rows[0]);

          await client.query(
            `UPDATE products
             SET stock = stock - $1,
                 sold = sold + $1,
                 updated_at = NOW()
             WHERE id = $2`,
            [line.quantity, line.productId]
          );
        }

        if (orderedFromCart) {
          await client.query("DELETE FROM cart_items WHERE user_id = $1", [req.user.sub]);
        }

        return { order: serializeOrder(orderRow, insertedItems), idempotentReplay: false };
      });
    } catch (err) {
      if (err.code === "23505") {
        const replayed = await withTransaction((client) =>
          fetchOrderWithItems(client, req.user.sub, idempotencyKey)
        );
        if (replayed) {
          return res.status(200).json({ order: replayed, idempotentReplay: true });
        }
      }
      throw err;
    }

    return res.status(result.idempotentReplay ? 200 : 201).json(result);
  } catch (err) {
    if (err.status) {
      return res.status(err.status).json({ error: err.message });
    }
    if (err.code === "23514") {
      return res.status(409).json({ error: "Insufficient stock available." });
    }
    return next(err);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const ordersRes = await queryRead(
      `SELECT * FROM orders
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [req.user.sub]
    );

    if (ordersRes.rows.length === 0) {
      return res.json({ orders: [] });
    }

    const orderIds = ordersRes.rows.map((o) => o.id);
    const itemsRes = await queryRead(
      `SELECT * FROM order_items
       WHERE order_id = ANY($1::bigint[])
       ORDER BY id ASC`,
      [orderIds]
    );

    const itemsByOrder = new Map();
    for (const item of itemsRes.rows) {
      const key = String(item.order_id);
      if (!itemsByOrder.has(key)) {
        itemsByOrder.set(key, []);
      }
      itemsByOrder.get(key).push(item);
    }

    const orders = ordersRes.rows.map((order) =>
      serializeOrder(order, itemsByOrder.get(String(order.id)) || [])
    );
    return res.json({ orders });
  } catch (err) {
    return next(err);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    if (Number.isNaN(orderId)) {
      return res.status(400).json({ error: "Invalid order ID." });
    }

    const orderRes = await queryRead("SELECT * FROM orders WHERE id = $1", [orderId]);
    const orderRow = orderRes.rows[0];
    if (!orderRow) {
      return res.status(404).json({ error: "Order not found." });
    }
    if (Number(orderRow.user_id) !== Number(req.user.sub) && req.user.role !== "admin") {
      return res.status(403).json({ error: "Access denied." });
    }

    const itemsRes = await queryRead(
      "SELECT * FROM order_items WHERE order_id = $1 ORDER BY id ASC",
      [orderId]
    );

    return res.json({ order: serializeOrder(orderRow, itemsRes.rows) });
  } catch (err) {
    return next(err);
  }
});

router.patch("/:id/status", requireAdmin, async (req, res, next) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    const status = String(req.body.status || "").toLowerCase();
    const allowed = new Set(["pending", "confirmed", "shipped", "delivered", "cancelled"]);
    if (!allowed.has(status)) {
      return res.status(400).json({ error: "Invalid order status." });
    }

    const { rows } = await queryWrite(
      "UPDATE orders SET status = $1 WHERE id = $2 RETURNING *",
      [status, orderId]
    );
    if (!rows[0]) {
      return res.status(404).json({ error: "Order not found." });
    }

    const itemsRes = await queryRead("SELECT * FROM order_items WHERE order_id = $1", [orderId]);
    return res.json({ order: serializeOrder(rows[0], itemsRes.rows) });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
