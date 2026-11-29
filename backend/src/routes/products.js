const express = require("express");
const env = require("../config/env");
const { queryRead, queryWrite } = require("../config/db");
const { authenticate, requireAdmin } = require("../middleware/auth");
const { serializeProduct } = require("../utils/serializers");
const { createProductRecord, updateProductRecord } = require("../utils/productQueries");

const router = express.Router();

const SORT_MAP = {
  price_asc: "p.price ASC, p.id ASC",
  price_desc: "p.price DESC, p.id ASC",
  newest: "p.created_at DESC, p.id DESC",
  popular: "p.sold DESC, p.views DESC, p.id ASC",
};

router.get("/collections", async (_req, res, next) => {
  try {
    const [collectionsRes, categoriesRes, newCountRes] = await Promise.all([
      queryRead(
        `SELECT collection_tag AS name, COUNT(*)::int AS count
         FROM products
         GROUP BY collection_tag
         ORDER BY count DESC, name ASC`
      ),
      queryRead(
        `SELECT category AS name, COUNT(*)::int AS count
         FROM products
         GROUP BY category
         ORDER BY name ASC`
      ),
      queryRead(
        `SELECT COUNT(*)::int AS count FROM products WHERE is_new_this_week = true`
      ),
    ]);

    res.json({
      collections: collectionsRes.rows,
      categories: categoriesRes.rows,
      newThisWeekCount: newCountRes.rows[0]?.count || 0,
      serverId: env.SERVER_ID,
    });
  } catch (err) {
    next(err);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const {
      category,
      collection,
      search,
      isNew,
      featured,
      size,
      minPrice,
      maxPrice,
      inStock,
      sort,
      limit,
      offset,
    } = req.query;

    const conditions = [];
    const params = [];

    if (category && String(category).toLowerCase() !== "all") {
      params.push(String(category).toLowerCase());
      conditions.push(`p.category = $${params.length}`);
    }

    if (collection) {
      params.push(String(collection));
      conditions.push(`p.collection_tag ILIKE $${params.length}`);
    }

    if (search && String(search).trim()) {
      params.push(`%${String(search).trim()}%`);
      conditions.push(
        `(p.name ILIKE $${params.length} OR p.subtitle ILIKE $${params.length} OR p.description ILIKE $${params.length})`
      );
    }

    if (isNew === "true") {
      conditions.push("p.is_new_this_week = true");
    }

    if (featured === "true") {
      conditions.push("p.is_featured_hero = true");
    }

    if (inStock === "true") {
      conditions.push("p.stock > 0");
    }

    if (minPrice !== undefined && minPrice !== "" && !Number.isNaN(Number(minPrice))) {
      params.push(Number(minPrice));
      conditions.push(`p.price >= $${params.length}`);
    }

    if (maxPrice !== undefined && maxPrice !== "" && !Number.isNaN(Number(maxPrice))) {
      params.push(Number(maxPrice));
      conditions.push(`p.price <= $${params.length}`);
    }

    if (size && String(size).trim()) {
      params.push(JSON.stringify([String(size).trim().toUpperCase()]));
      conditions.push(`p.sizes @> $${params.length}::jsonb`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const orderBy = SORT_MAP[sort] || "p.id ASC";
    const parsedLimit = Math.min(Math.max(parseInt(limit || "50", 10) || 50, 1), 100);
    const parsedOffset = Math.max(parseInt(offset || "0", 10) || 0, 0);

    const countQuery = `SELECT COUNT(*)::int AS total FROM products p ${whereClause}`;
    const listQuery = `
      SELECT p.*,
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
      ${whereClause}
      ORDER BY ${orderBy}
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const [countRes, listRes, newWeekRes] = await Promise.all([
      queryRead(countQuery, params),
      queryRead(listQuery, [...params, parsedLimit, parsedOffset]),
      queryRead("SELECT COUNT(*)::int AS count FROM products WHERE is_new_this_week = true"),
    ]);

    res.json({
      items: listRes.rows.map((row) => serializeProduct(row)),
      total: countRes.rows[0]?.total || 0,
      count: listRes.rows.length,
      newThisWeekCount: newWeekRes.rows[0]?.count || 0,
      serverId: env.SERVER_ID,
    });
  } catch (err) {
    next(err);
  }
});

async function findProductRow(idOrSlug) {
  const isNumeric = /^\d+$/.test(String(idOrSlug));
  const sql = isNumeric
    ? "SELECT * FROM products WHERE id = $1"
    : "SELECT * FROM products WHERE slug = $1";
  const param = isNumeric ? parseInt(idOrSlug, 10) : String(idOrSlug);
  const { rows } = await queryRead(sql, [param]);
  return rows[0] || null;
}

router.get("/:id", async (req, res, next) => {
  try {
    const product = await findProductRow(req.params.id);
    if (!product) {
      return res.status(404).json({ error: "Product not found." });
    }

    const reviewsRes = await queryRead(
      `SELECT id, author_name, rating, comment, created_at
       FROM reviews
       WHERE product_id = $1
       ORDER BY created_at DESC`,
      [product.id]
    );

    const reviews = reviewsRes.rows;
    const avg =
      reviews.length > 0
        ? reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length
        : null;

    product.review_count = reviews.length;
    product.rating_average = avg;

    return res.json({
      product: serializeProduct(product, reviews),
      serverId: env.SERVER_ID,
    });
  } catch (err) {
    return next(err);
  }
});

router.post("/:id/view", async (req, res, next) => {
  try {
    const isNumeric = /^\d+$/.test(String(req.params.id));
    if (!isNumeric) {
      return res.status(400).json({ error: "Numeric product ID required." });
    }
    const { rows } = await queryWrite(
      `UPDATE products SET views = views + 1 WHERE id = $1 RETURNING id, views`,
      [parseInt(req.params.id, 10)]
    );
    if (!rows[0]) {
      return res.status(404).json({ error: "Product not found." });
    }
    return res.json({ id: rows[0].id, views: rows[0].views });
  } catch (err) {
    return next(err);
  }
});

router.post("/:id/reviews", authenticate, async (req, res, next) => {
  try {
    const productId = parseInt(req.params.id, 10);
    if (Number.isNaN(productId)) {
      return res.status(400).json({ error: "Invalid product ID." });
    }

    const rating = parseInt(req.body.rating, 10);
    const comment = String(req.body.comment || "").trim();
    if (Number.isNaN(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: "Rating must be between 1 and 5." });
    }
    if (comment.length < 2) {
      return res.status(400).json({ error: "Review comment cannot be empty." });
    }

    const productCheck = await queryRead("SELECT id FROM products WHERE id = $1", [productId]);
    if (!productCheck.rows[0]) {
      return res.status(404).json({ error: "Product not found." });
    }

    const inserted = await queryWrite(
      `INSERT INTO reviews (product_id, user_id, author_name, rating, comment)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, author_name, rating, comment, created_at`,
      [productId, req.user.sub, req.user.fullName || "Customer", rating, comment]
    );

    const r = inserted.rows[0];
    return res.status(201).json({
      review: {
        id: r.id,
        authorName: r.author_name,
        rating: r.rating,
        comment: r.comment,
        createdAt: r.created_at,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.post("/", authenticate, requireAdmin, async (req, res, next) => {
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

router.put("/:id", authenticate, requireAdmin, async (req, res, next) => {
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

router.delete("/:id", authenticate, requireAdmin, async (req, res, next) => {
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
        error: "Product is referenced by existing orders. Set stock to 0 instead.",
      });
    }
    return next(err);
  }
});

module.exports = router;
