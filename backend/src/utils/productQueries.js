const { queryWrite, withTransaction } = require("../config/db");

/**
 * Shared product creation/update logic used by both /api/products and /api/admin/products.
 * Keeps price_cents and initial_stock synchronized with Member 2's consistency invariants.
 */
async function createProductRecord(payload) {
  const {
    slug,
    name,
    subtitle = "Essential Collection",
    description = "",
    category = "men",
    collectionTag = "XIV 23-24",
    price,
    image = "/images/catalog/men-s-t-shirt-green.jpg",
    gallery = [],
    colors = [],
    sizes = ["S", "M", "L", "XL"],
    stock = 20,
    isNewThisWeek = false,
    isFeaturedHero = false,
  } = payload;

  if (!name || price === undefined || Number.isNaN(Number(price)) || Number(price) < 0) {
    const err = new Error("Valid product name and price are required.");
    err.status = 400;
    throw err;
  }

  const generatedSlug =
    slug ||
    `${String(name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")}-${Date.now()}`;

  const cleanColors = Array.isArray(colors) ? colors : [];
  const primaryImage = image || cleanColors[0]?.image || "/images/catalog/men-s-t-shirt-green.jpg";
  const numericPrice = Number(Number(price).toFixed(2));
  const priceCents = Math.round(numericPrice * 100);
  const cleanStock = Math.max(parseInt(stock, 10) || 0, 0);

  const { rows } = await queryWrite(
    `INSERT INTO products (
      slug, name, subtitle, description, category, collection_tag,
      price, price_cents, image, gallery, colors, sizes,
      stock, initial_stock, is_new_this_week, is_featured_hero
    ) VALUES (
      $1, $2, $3, $4, $5, $6,
      $7, $8, $9, $10::jsonb, $11::jsonb, $12::jsonb,
      $13, $14, $15, $16
    ) RETURNING *`,
    [
      generatedSlug,
      String(name).trim(),
      String(subtitle).trim(),
      String(description),
      String(category).toLowerCase(),
      String(collectionTag),
      numericPrice,
      priceCents,
      primaryImage,
      JSON.stringify(Array.isArray(gallery) ? gallery : []),
      JSON.stringify(cleanColors),
      JSON.stringify(Array.isArray(sizes) && sizes.length > 0 ? sizes : ["S", "M", "L", "XL"]),
      cleanStock,
      cleanStock,
      Boolean(isNewThisWeek),
      Boolean(isFeaturedHero),
    ]
  );

  return rows[0];
}

async function updateProductRecord(productId, payload) {
  const {
    name,
    subtitle,
    description,
    category,
    collectionTag,
    price,
    image,
    gallery,
    colors,
    sizes,
    stock,
    isNewThisWeek,
    isFeaturedHero,
  } = payload;

  return withTransaction(async (client) => {
    const existingRes = await client.query(
      "SELECT * FROM products WHERE id = $1 FOR UPDATE",
      [productId]
    );
    if (!existingRes.rows[0]) {
      return null;
    }

    const nextPrice =
      price !== undefined && price !== null && !Number.isNaN(Number(price))
        ? Number(Number(price).toFixed(2))
        : null;
    const nextPriceCents = nextPrice !== null ? Math.round(nextPrice * 100) : null;

    let nextStock = null;
    let nextInitialStock = null;
    if (stock !== undefined && stock !== null) {
      nextStock = Math.max(parseInt(stock, 10) || 0, 0);
      const soldRes = await client.query(
        "SELECT COALESCE(SUM(quantity), 0)::int AS sold_qty FROM order_items WHERE product_id = $1",
        [productId]
      );
      nextInitialStock = nextStock + (soldRes.rows[0]?.sold_qty || 0);
    }

    const { rows } = await client.query(
      `UPDATE products
       SET name = COALESCE($1, name),
           subtitle = COALESCE($2, subtitle),
           description = COALESCE($3, description),
           category = COALESCE($4, category),
           collection_tag = COALESCE($5, collection_tag),
           price = COALESCE($6, price),
           price_cents = COALESCE($7, price_cents),
           image = COALESCE($8, image),
           gallery = COALESCE($9::jsonb, gallery),
           colors = COALESCE($10::jsonb, colors),
           sizes = COALESCE($11::jsonb, sizes),
           stock = COALESCE($12, stock),
           initial_stock = COALESCE($13, initial_stock),
           is_new_this_week = COALESCE($14, is_new_this_week),
           is_featured_hero = COALESCE($15, is_featured_hero),
           updated_at = NOW()
       WHERE id = $16
       RETURNING *`,
      [
        name ?? null,
        subtitle ?? null,
        description ?? null,
        category ? String(category).toLowerCase() : null,
        collectionTag ?? null,
        nextPrice,
        nextPriceCents,
        image ?? null,
        Array.isArray(gallery) ? JSON.stringify(gallery) : null,
        Array.isArray(colors) ? JSON.stringify(colors) : null,
        Array.isArray(sizes) ? JSON.stringify(sizes) : null,
        nextStock,
        nextInitialStock,
        isNewThisWeek !== undefined ? Boolean(isNewThisWeek) : null,
        isFeaturedHero !== undefined ? Boolean(isFeaturedHero) : null,
        productId,
      ]
    );

    return rows[0];
  });
}

module.exports = { createProductRecord, updateProductRecord };
