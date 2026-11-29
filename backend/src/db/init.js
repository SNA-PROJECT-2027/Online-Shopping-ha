const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");
const { Client } = require("pg");
const env = require("../config/env");
const { writePool, withTransaction } = require("../config/db");
const { SEED_PRODUCTS, DEFAULT_SITE_SETTINGS } = require("./seedData");

async function ensureDatabaseExists() {
  let targetUrl;
  try {
    targetUrl = new URL(env.DATABASE_URL);
  } catch {
    return;
  }

  const dbName = targetUrl.pathname.replace(/^\//, "");
  if (!dbName || dbName === "postgres") return;

  try {
    await writePool.query("SELECT 1");
    return;
  } catch (err) {
    // 3D000 = invalid_catalog_name (standalone Postgres where target DB was not created yet)
    if (err.code !== "3D000") {
      throw err;
    }
  }

  const adminUrl = new URL(env.DATABASE_URL);
  adminUrl.pathname = "/postgres";
  const adminClient = new Client({
    connectionString: adminUrl.toString(),
    ssl: env.DB_SSL ? { rejectUnauthorized: false } : false,
  });

  try {
    await adminClient.connect();
    const safeDbName = dbName.replace(/[^a-zA-Z0-9_]/g, "");
    if (!safeDbName) throw new Error(`Invalid database name: ${dbName}`);
    await adminClient.query(`CREATE DATABASE "${safeDbName}"`);
    console.log(`[${env.SERVER_ID}] Created PostgreSQL database "${safeDbName}".`);
  } finally {
    await adminClient.end().catch(() => {});
  }
}

async function seedUser(client, { username, fullName, email, password, role, shippingAddress = {} }) {
  const passwordHash = await bcrypt.hash(password, 10);
  await client.query(
    `INSERT INTO users (username, full_name, email, password_hash, role, is_admin, shipping_address)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
     ON CONFLICT (email) DO NOTHING`,
    [username, fullName, email, passwordHash, role, role === "admin", JSON.stringify(shippingAddress)]
  );
}

async function seedIfEmpty(client) {
  const { rows: countRows } = await client.query("SELECT COUNT(*)::int AS count FROM products");
  if (countRows[0].count === 0) {
    for (const product of SEED_PRODUCTS) {
      const price = Number(product.price);
      const priceCents = Math.round(price * 100);
      const inserted = await client.query(
        `INSERT INTO products (
          slug, name, subtitle, description, category, collection_tag,
          price, price_cents, image, gallery, colors, sizes,
          stock, initial_stock, is_new_this_week, is_featured_hero, views, sold
        ) VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8, $9, $10::jsonb, $11::jsonb, $12::jsonb,
          $13, $14, $15, $16, $17, $18
        )
        ON CONFLICT (slug) DO NOTHING
        RETURNING id`,
        [
          product.slug,
          product.name,
          product.subtitle,
          product.description,
          product.category,
          product.collection_tag,
          price,
          priceCents,
          product.image,
          JSON.stringify(product.gallery),
          JSON.stringify(product.colors),
          JSON.stringify(product.sizes),
          product.stock,
          product.stock,
          product.is_new_this_week,
          product.is_featured_hero,
          product.views,
          product.sold,
        ]
      );

      const productId = inserted.rows[0]?.id;
      if (productId && Array.isArray(product.reviews)) {
        for (const rev of product.reviews) {
          await client.query(
            `INSERT INTO reviews (product_id, author_name, rating, comment)
             VALUES ($1, $2, $3, $4)`,
            [productId, rev.author_name, rev.rating, rev.comment]
          );
        }
      }
    }
    console.log(`[${env.SERVER_ID}] Seeded ${SEED_PRODUCTS.length} XIV fashion products.`);
  }

  await seedUser(client, {
    username: "customer",
    fullName: "Rayane Meziti",
    email: "customer@xivvogue.com",
    password: "Customer123!",
    role: "customer",
    shippingAddress: {
      street: "14 Rue Didouche Mourad",
      city: "Algiers",
      country: "Algeria",
      postalCode: "16000",
      phone: "+213 555 010 203",
    },
  });

  await seedUser(client, {
    username: "admin",
    fullName: "XIV Atelier Admin",
    email: "admin@xivvogue.com",
    password: "Admin123!",
    role: "admin",
  });

  await seedUser(client, {
    username: "alice",
    fullName: "Alice Martin",
    email: "alice@xivvogue.com",
    password: "alice123",
    role: "customer",
  });

  await seedUser(client, {
    username: "bob",
    fullName: "Bob Karim",
    email: "bob@xivvogue.com",
    password: "bob123",
    role: "customer",
  });

  await client.query(
    `INSERT INTO site_settings (key, value)
     VALUES ('storefront', $1::jsonb)
     ON CONFLICT (key) DO NOTHING`,
    [JSON.stringify(DEFAULT_SITE_SETTINGS)]
  );
}

async function initDatabase() {
  await ensureDatabaseExists();
  const schemaPath = path.resolve(__dirname, "../../db/schema.sql");
  const schemaSql = fs.readFileSync(schemaPath, "utf8");

  await withTransaction(async (client) => {
    // Transaction-level lock (safe for PgBouncer transaction pooling) so concurrent replicas don't race
    await client.query("SELECT pg_advisory_xact_lock(842100)");

    const { rows } = await client.query(`
      SELECT
        to_regclass('public.users') IS NOT NULL AS has_users,
        to_regclass('public.products') IS NOT NULL AS has_products,
        to_regclass('public.reviews') IS NOT NULL AS has_reviews,
        to_regclass('public.cart_items') IS NOT NULL AS has_cart,
        to_regclass('public.wishlist_items') IS NOT NULL AS has_wishlist,
        to_regclass('public.orders') IS NOT NULL AS has_orders,
        to_regclass('public.order_items') IS NOT NULL AS has_order_items,
        to_regclass('public.site_settings') IS NOT NULL AS has_settings
    `);
    const status = rows[0];
    const allTablesExist =
      status.has_users &&
      status.has_products &&
      status.has_reviews &&
      status.has_cart &&
      status.has_wishlist &&
      status.has_orders &&
      status.has_order_items &&
      status.has_settings;

    if (!allTablesExist) {
      await client.query(schemaSql);
    }

    await seedIfEmpty(client);
  });

  console.log(`[${env.SERVER_ID}] Database schema & seed verified.`);
}

if (require.main === module) {
  initDatabase()
    .then(() => {
      console.log("Database initialization complete.");
      process.exit(0);
    })
    .catch((err) => {
      console.error("Database initialization failed:", err.message);
      process.exit(1);
    });
}

module.exports = { initDatabase, seedIfEmpty };
