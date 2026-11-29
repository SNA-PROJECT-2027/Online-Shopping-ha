const express = require("express");
const { queryRead, queryWrite } = require("../config/db");
const { authenticate } = require("../middleware/auth");
const { serializeProduct } = require("../utils/serializers");

const router = express.Router();

async function getWishlistProducts(userId, runner = queryRead) {
  const { rows } = await runner(
    `SELECT p.*
     FROM wishlist_items w
     JOIN products p ON p.id = w.product_id
     WHERE w.user_id = $1
     ORDER BY w.created_at DESC`,
    [userId]
  );
  return rows.map((row) => serializeProduct(row));
}

router.use(authenticate);

router.get("/", async (req, res, next) => {
  try {
    const items = await getWishlistProducts(req.user.sub, queryRead);
    res.json({ items, count: items.length });
  } catch (err) {
    next(err);
  }
});

router.post("/:productId", async (req, res, next) => {
  try {
    const productId = parseInt(req.params.productId, 10);
    if (Number.isNaN(productId)) {
      return res.status(400).json({ error: "Invalid productId." });
    }

    const exists = await queryRead(
      "SELECT id FROM wishlist_items WHERE user_id = $1 AND product_id = $2",
      [req.user.sub, productId]
    );

    let wishlisted;
    if (exists.rows.length > 0) {
      await queryWrite("DELETE FROM wishlist_items WHERE id = $1", [exists.rows[0].id]);
      wishlisted = false;
    } else {
      const prod = await queryRead("SELECT id FROM products WHERE id = $1", [productId]);
      if (!prod.rows[0]) {
        return res.status(404).json({ error: "Product not found." });
      }
      await queryWrite(
        "INSERT INTO wishlist_items (user_id, product_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
        [req.user.sub, productId]
      );
      wishlisted = true;
    }

    const items = await getWishlistProducts(req.user.sub, queryWrite);
    return res.json({ wishlisted, items, count: items.length });
  } catch (err) {
    return next(err);
  }
});

router.delete("/:productId", async (req, res, next) => {
  try {
    const productId = parseInt(req.params.productId, 10);
    await queryWrite(
      "DELETE FROM wishlist_items WHERE user_id = $1 AND product_id = $2",
      [req.user.sub, productId]
    );
    const items = await getWishlistProducts(req.user.sub, queryWrite);
    return res.json({ wishlisted: false, items, count: items.length });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
