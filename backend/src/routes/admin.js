const express = require("express");
const bcrypt = require("bcryptjs");
const env = require("../config/env");
const { queryRead, queryWrite, withTransaction } = require("../config/db");
const { authenticate, requireAdmin } = require("../middleware/auth");
const { serializeUser, serializeProduct, serializeOrder } = require("../utils/serializers");
const { createProductRecord, updateProductRecord } = require("../utils/productQueries");
const { DEFAULT_SITE_SETTINGS } = require("../db/seedData");

const router = express.Router();

router.use(authenticate, requireAdmin);

const ALLOWED_ORDER_STATUSES = new Set([
  "pending",
  "confirmed",
  "shipped",
  "delivered",
  "cancelled",
]);

// --- Overview & Dashboard KPIs ---
router.get("/overview", async (_req, res, next) => {
  try {
    const [ordersRes, productsRes] = await Promise.all([
      queryRead(
        `SELECT o.*, u.full_name AS customer_name, u.email AS customer_email
         FROM orders o
         LEFT JOIN users u ON u.id = o.user_id
         ORDER BY o.created_at DESC`
      ),
      queryRead("SELECT * FROM products ORDER BY id ASC"),
    ]);

    let itemsByOrder = new Map();
    if (ordersRes.rows.length > 0) {
      const orderIds = ordersRes.rows.map((o) => o.id);
      const itemsRes = await queryRead(
        `SELECT * FROM order_items
         WHERE order_id = ANY($1::bigint[])
         ORDER BY id ASC`,
        [orderIds]
      );
      for (const item of itemsRes.rows) {
        const key = String(item.order_id);
        if (!itemsByOrder.has(key)) itemsByOrder.set(key, []);
        itemsByOrder.get(key).push(item);
      }
    }

    const orders = ordersRes.rows.map((row) => ({
      ...serializeOrder(row, itemsByOrder.get(String(row.id)) || []),
      userId: row.user_id,
      customerName: row.customer_name || row.shipping_address?.fullName || "Customer",
      customerEmail: row.customer_email || "",
    }));

    const products = productsRes.rows.map((row) => serializeProduct(row));

    return res.json({
      serverId: env.SERVER_ID,
      summary: {
        totalOrders: orders.length,
        totalProducts: products.length,
        totalStockLeft: products.reduce((sum, p) => sum + p.stock, 0),
        revenue: Number(
          orders
            .filter((o) => o.status !== "cancelled")
            .reduce((sum, o) => sum + o.total, 0)
            .toFixed(2)
        ),
      },
      orders,
      products,
    });
  } catch (err) {
    return next(err);
  }
});

router.get("/stats", async (_req, res, next) => {
  try {
    const [
      revenueRes,
      ordersByStatusRes,
      usersCountRes,
      productsStatsRes,
      reviewsCountRes,
      recentOrdersRes,
    ] = await Promise.all([
      queryRead(
        `SELECT COALESCE(SUM(total), 0)::numeric(12,2) AS revenue,
                COUNT(*)::int AS total_orders
         FROM orders
         WHERE status <> 'cancelled'`
      ),
      queryRead(
        `SELECT status, COUNT(*)::int AS count
         FROM orders
         GROUP BY status`
      ),
      queryRead(`SELECT COUNT(*)::int AS count FROM users`),
      queryRead(
        `SELECT COUNT(*)::int AS total_products,
                COUNT(*) FILTER (WHERE stock <= 10)::int AS low_stock_count,
                COALESCE(SUM(sold), 0)::int AS total_units_sold
         FROM products`
      ),
      queryRead(`SELECT COUNT(*)::int AS count FROM reviews`),
      queryRead(
        `SELECT o.*, u.full_name AS customer_name, u.email AS customer_email
         FROM orders o
         LEFT JOIN users u ON u.id = o.user_id
         ORDER BY o.created_at DESC
         LIMIT 5`
      ),
    ]);

    res.json({
      serverId: env.SERVER_ID,
      kpis: {
        revenue: Number(revenueRes.rows[0]?.revenue || 0),
        totalOrders: revenueRes.rows[0]?.total_orders || 0,
        totalUsers: usersCountRes.rows[0]?.count || 0,
        totalProducts: productsStatsRes.rows[0]?.total_products || 0,
        lowStockCount: productsStatsRes.rows[0]?.low_stock_count || 0,
        totalUnitsSold: productsStatsRes.rows[0]?.total_units_sold || 0,
        totalReviews: reviewsCountRes.rows[0]?.count || 0,
      },
      ordersByStatus: ordersByStatusRes.rows,
      recentOrders: recentOrdersRes.rows.map((r) => ({
        id: r.id,
        orderNumber: r.order_number,
        status: r.status,
        total: Number(r.total),
        customerName: r.customer_name || "Customer",
        customerEmail: r.customer_email || "",
        handledByServer: r.handled_by_server,
        createdAt: r.created_at,
      })),
    });
  } catch (err) {
    next(err);
  }
});

// --- Products Management ---
router.get("/products", async (_req, res, next) => {
  try {
    const { rows } = await queryRead(
      `SELECT p.*,
              COALESCE(r.review_count, 0)::int AS review_count,
              r.rating_average
       FROM products p
       LEFT JOIN (
         SELECT product_id,
                COUNT(*)::int AS review_count,
                AVG(rating)::numeric(3,2) AS rating_average
         FROM reviews
         GROUP BY product_id
       ) r ON r.product_id = p.id
       ORDER BY p.id DESC`
    );
    res.json({ items: rows.map((row) => serializeProduct(row)) });
  } catch (err) {
    next(err);
  }
});

router.post("/products", async (req, res, next) => {
  try {
    const product = await createProductRecord(req.body);
    return res.status(201).json({ product: serializeProduct(product, []) });
  } catch (err) {
    if (err.status) {
      return res.status(err.status).json({ error: err.message });
    }
    return next(err);
  }
});

router.put("/products/:id", async (req, res, next) => {
  try {
    const productId = parseInt(req.params.id, 10);
    if (Number.isNaN(productId)) {
      return res.status(400).json({ error: "Invalid product ID." });
    }

    const product = await updateProductRecord(productId, req.body);
    if (!product) {
      return res.status(404).json({ error: "Product not found." });
    }
    return res.json({ product: serializeProduct(product) });
  } catch (err) {
    return next(err);
  }
});

router.delete("/products/:id", async (req, res, next) => {
  try {
    const productId = parseInt(req.params.id, 10);
    if (Number.isNaN(productId)) {
      return res.status(400).json({ error: "Invalid product ID." });
    }
    const { rowCount } = await queryWrite("DELETE FROM products WHERE id = $1", [productId]);
    if (rowCount === 0) {
      return res.status(404).json({ error: "Product not found." });
    }
    return res.json({ ok: true });
  } catch (err) {
    if (err.code === "23503") {
      return res.status(409).json({
        error: "Product is referenced by existing orders. Set stock to 0 instead or delete those orders first.",
      });
    }
    return next(err);
  }
});

// --- Orders / Commands Management ---
router.get("/orders", async (_req, res, next) => {
  try {
    const ordersRes = await queryRead(
      `SELECT o.*, u.full_name AS customer_name, u.email AS customer_email
       FROM orders o
       LEFT JOIN users u ON u.id = o.user_id
       ORDER BY o.created_at DESC`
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
      if (!itemsByOrder.has(key)) itemsByOrder.set(key, []);
      itemsByOrder.get(key).push(item);
    }

    const orders = ordersRes.rows.map((row) => ({
      ...serializeOrder(row, itemsByOrder.get(String(row.id)) || []),
      userId: row.user_id,
      customerName: row.customer_name || row.shipping_address?.fullName || "Customer",
      customerEmail: row.customer_email || "",
    }));

    return res.json({ orders });
  } catch (err) {
    return next(err);
  }
});

router.patch("/orders/:id/status", async (req, res, next) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    const status = String(req.body.status || "").toLowerCase();
    if (!ALLOWED_ORDER_STATUSES.has(status)) {
      return res.status(400).json({ error: "Invalid order status." });
    }

    const { rows } = await queryWrite(
      "UPDATE orders SET status = $1 WHERE id = $2 RETURNING *",
      [status, orderId]
    );
    if (!rows[0]) {
      return res.status(404).json({ error: "Order not found." });
    }

    const itemsRes = await queryRead(
      "SELECT * FROM order_items WHERE order_id = $1 ORDER BY id ASC",
      [orderId]
    );
    return res.json({ order: serializeOrder(rows[0], itemsRes.rows) });
  } catch (err) {
    return next(err);
  }
});

router.delete("/orders/:id", async (req, res, next) => {
  try {
    const orderId = parseInt(req.params.id, 10);
    if (Number.isNaN(orderId)) {
      return res.status(400).json({ error: "Invalid order ID." });
    }

    const deleted = await withTransaction(async (client) => {
      const itemsRes = await client.query(
        "SELECT product_id, quantity FROM order_items WHERE order_id = $1",
        [orderId]
      );
      for (const item of itemsRes.rows) {
        await client.query(
          `UPDATE products
           SET stock = stock + $1,
               sold = GREATEST(sold - $1, 0),
               updated_at = NOW()
           WHERE id = $2`,
          [item.quantity, item.product_id]
        );
      }
      const { rowCount } = await client.query("DELETE FROM orders WHERE id = $1", [orderId]);
      return rowCount > 0;
    });

    if (!deleted) {
      return res.status(404).json({ error: "Order not found." });
    }
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

// --- Users Management ---
router.get("/users", async (_req, res, next) => {
  try {
    const { rows } = await queryRead(
      `SELECT u.id, u.username, u.full_name, u.email, u.role, u.is_admin,
              u.preferred_language, u.shipping_address, u.created_at,
              COUNT(o.id)::int AS order_count,
              COALESCE(SUM(o.total) FILTER (WHERE LOWER(o.status) <> 'cancelled'), 0)::numeric(12,2) AS total_spent
       FROM users u
       LEFT JOIN orders o ON o.user_id = u.id
       GROUP BY u.id
       ORDER BY u.id DESC`
    );

    res.json({
      users: rows.map((row) => ({
        ...serializeUser(row),
        orderCount: row.order_count || 0,
        totalSpent: Number(row.total_spent || 0),
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.post("/users", async (req, res, next) => {
  try {
    const fullName = String(req.body.fullName || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const role = req.body.role === "admin" ? "admin" : "customer";

    if (fullName.length < 2 || !email.includes("@") || password.length < 6) {
      return res.status(400).json({
        error: "Valid fullName, email, and password (min 6 chars) are required.",
      });
    }

    const exists = await queryRead("SELECT id FROM users WHERE email = $1", [email]);
    if (exists.rows.length > 0) {
      return res.status(409).json({ error: "Email already exists." });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const { rows } = await queryWrite(
      `INSERT INTO users (username, full_name, email, password_hash, role, is_admin)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, username, full_name, email, role, is_admin, preferred_language, shipping_address, created_at`,
      [email, fullName, email, passwordHash, role, role === "admin"]
    );

    return res.status(201).json({ user: { ...serializeUser(rows[0]), orderCount: 0, totalSpent: 0 } });
  } catch (err) {
    return next(err);
  }
});

router.patch("/users/:id", async (req, res, next) => {
  try {
    const targetId = parseInt(req.params.id, 10);
    if (Number.isNaN(targetId)) {
      return res.status(400).json({ error: "Invalid user ID." });
    }

    const role = req.body.role;
    const fullName =
      req.body.fullName !== undefined ? String(req.body.fullName).trim() : undefined;
    const newPassword = req.body.newPassword ? String(req.body.newPassword) : undefined;

    if (role !== undefined && role !== "customer" && role !== "admin") {
      return res.status(400).json({ error: "Role must be 'customer' or 'admin'." });
    }
    if (targetId === req.user.sub && role && role !== "admin") {
      return res.status(400).json({ error: "You cannot demote your own admin account." });
    }

    let passwordHash = null;
    if (newPassword) {
      if (newPassword.length < 6) {
        return res.status(400).json({ error: "New password must be at least 6 characters." });
      }
      passwordHash = await bcrypt.hash(newPassword, 10);
    }

    const isAdminVal = role !== undefined ? role === "admin" : null;
    const { rows } = await queryWrite(
      `UPDATE users
       SET full_name = COALESCE($1, full_name),
           role = COALESCE($2, role),
           is_admin = COALESCE($3, is_admin),
           password_hash = COALESCE($4, password_hash),
           updated_at = NOW()
       WHERE id = $5
       RETURNING id, username, full_name, email, role, is_admin, preferred_language, shipping_address, created_at`,
      [fullName || null, role || null, isAdminVal, passwordHash, targetId]
    );

    if (!rows[0]) {
      return res.status(404).json({ error: "User not found." });
    }

    return res.json({ user: serializeUser(rows[0]) });
  } catch (err) {
    return next(err);
  }
});

router.delete("/users/:id", async (req, res, next) => {
  try {
    const targetId = parseInt(req.params.id, 10);
    if (targetId === req.user.sub) {
      return res.status(400).json({ error: "You cannot delete your own account while signed in." });
    }

    const { rowCount } = await queryWrite("DELETE FROM users WHERE id = $1", [targetId]);
    if (rowCount === 0) {
      return res.status(404).json({ error: "User not found." });
    }
    return res.json({ ok: true });
  } catch (err) {
    if (err.code === "23503") {
      return res.status(409).json({
        error: "Cannot delete a user who has existing orders. Delete their orders first.",
      });
    }
    return next(err);
  }
});

// --- Comments / Reviews Moderation ---
router.get("/reviews", async (_req, res, next) => {
  try {
    const { rows } = await queryRead(
      `SELECT r.id, r.product_id, r.user_id, r.author_name, r.rating, r.comment, r.created_at,
              p.name AS product_name, p.image AS product_image,
              u.email AS user_email
       FROM reviews r
       JOIN products p ON p.id = r.product_id
       LEFT JOIN users u ON u.id = r.user_id
       ORDER BY r.created_at DESC, r.id DESC`
    );

    res.json({
      reviews: rows.map((r) => ({
        id: r.id,
        productId: r.product_id,
        productName: r.product_name,
        productImage: r.product_image,
        userId: r.user_id,
        userEmail: r.user_email || null,
        authorName: r.author_name,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.created_at,
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.put("/reviews/:id", async (req, res, next) => {
  try {
    const reviewId = parseInt(req.params.id, 10);
    const authorName =
      req.body.authorName !== undefined ? String(req.body.authorName).trim() : undefined;
    const comment =
      req.body.comment !== undefined ? String(req.body.comment).trim() : undefined;
    const rating =
      req.body.rating !== undefined ? parseInt(req.body.rating, 10) : undefined;

    if (rating !== undefined && (Number.isNaN(rating) || rating < 1 || rating > 5)) {
      return res.status(400).json({ error: "Rating must be between 1 and 5." });
    }

    const { rows } = await queryWrite(
      `UPDATE reviews
       SET author_name = COALESCE($1, author_name),
           rating = COALESCE($2, rating),
           comment = COALESCE($3, comment)
       WHERE id = $4
       RETURNING *`,
      [authorName || null, rating ?? null, comment || null, reviewId]
    );

    if (!rows[0]) {
      return res.status(404).json({ error: "Comment not found." });
    }
    return res.json({
      review: {
        id: rows[0].id,
        productId: rows[0].product_id,
        authorName: rows[0].author_name,
        rating: rows[0].rating,
        comment: rows[0].comment,
        createdAt: rows[0].created_at,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.delete("/reviews/:id", async (req, res, next) => {
  try {
    const reviewId = parseInt(req.params.id, 10);
    const { rowCount } = await queryWrite("DELETE FROM reviews WHERE id = $1", [reviewId]);
    if (rowCount === 0) {
      return res.status(404).json({ error: "Comment not found." });
    }
    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

// --- Site / Storefront Settings ---
router.get("/settings", async (_req, res, next) => {
  try {
    const { rows } = await queryRead(
      "SELECT value FROM site_settings WHERE key = 'storefront'"
    );
    res.json({
      settings: { ...DEFAULT_SITE_SETTINGS, ...(rows[0]?.value || {}) },
    });
  } catch (err) {
    next(err);
  }
});

router.put("/settings", async (req, res, next) => {
  try {
    const currentRes = await queryRead(
      "SELECT value FROM site_settings WHERE key = 'storefront'"
    );
    const merged = {
      ...DEFAULT_SITE_SETTINGS,
      ...(currentRes.rows[0]?.value || {}),
      ...req.body,
    };

    if (merged.freeShippingThreshold !== undefined) {
      merged.freeShippingThreshold = Math.max(Number(merged.freeShippingThreshold) || 0, 0);
    }
    if (merged.standardShippingCost !== undefined) {
      merged.standardShippingCost = Math.max(Number(merged.standardShippingCost) || 0, 0);
    }

    await queryWrite(
      `INSERT INTO site_settings (key, value, updated_at)
       VALUES ('storefront', $1::jsonb, NOW())
       ON CONFLICT (key)
       DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [JSON.stringify(merged)]
    );

    res.json({ settings: merged });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
