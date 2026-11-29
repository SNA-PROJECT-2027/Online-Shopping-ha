const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const env = require("./config/env");
const { queryRead, isTransientError } = require("./config/db");
const { serverHeaders } = require("./middleware/serverHeaders");
const healthRoutes = require("./routes/health");
const authRoutes = require("./routes/auth");
const productRoutes = require("./routes/products");
const cartRoutes = require("./routes/cart");
const wishlistRoutes = require("./routes/wishlist");
const orderRoutes = require("./routes/orders");
const adminRoutes = require("./routes/admin");
const { DEFAULT_SITE_SETTINGS } = require("./db/seedData");

const app = express();

// Behind HAProxy #1 / Nginx reverse proxy
app.set("trust proxy", 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

const allowedOrigins =
  env.CORS_ORIGIN === "*"
    ? true
    : env.CORS_ORIGIN.split(",").map((origin) => origin.trim());

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
    exposedHeaders: ["X-App-Server"],
  })
);

app.use(express.json({ limit: "1mb" }));
app.use(serverHeaders);
app.use(morgan(env.NODE_ENV === "production" ? "combined" : "dev"));

// Health & topology routes (/health for HAProxy #1, /api/health, /api/ping, /api/topology)
app.use("/", healthRoutes);

// Stateless REST API routes mounted under /api (matches HAProxy #1 path rule)
app.use("/api/auth", authRoutes);
app.post("/api/login", authRoutes.loginHandler);
app.post("/api/register", authRoutes.registerHandler);
app.use("/api/products", productRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/admin", adminRoutes);

app.get("/api/settings", async (_req, res, next) => {
  try {
    const { rows } = await queryRead(
      "SELECT value FROM site_settings WHERE key = 'storefront'"
    );
    res.json({
      settings: { ...DEFAULT_SITE_SETTINGS, ...(rows[0]?.value || {}) },
      serverId: env.SERVER_ID,
    });
  } catch (err) {
    next(err);
  }
});

// Top-level /api/collections shortcut
app.get("/api/collections", async (_req, res, next) => {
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
      queryRead(`SELECT COUNT(*)::int AS count FROM products WHERE is_new_this_week = true`),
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

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: "Endpoint not found",
    path: req.originalUrl,
    serverId: env.SERVER_ID,
  });
});

// Global error handler
app.use((err, _req, res, _next) => {
  console.error(`[${env.SERVER_ID}] Request error:`, err);
  if (err.code === "23505") {
    return res.status(409).json({
      error: "A record with that unique value already exists.",
      serverId: env.SERVER_ID,
    });
  }
  if (err.code === "23514") {
    return res.status(409).json({
      error: "Operation violates a database integrity constraint (e.g. stock check).",
      serverId: env.SERVER_ID,
    });
  }

  const pgConnectivityCodes = new Set(["28P01", "28000", "3D000"]);
  const isDbDown = pgConnectivityCodes.has(err.code) || isTransientError(err);
  const status = err.status || (isDbDown ? 503 : 500);
  const message = isDbDown
    ? env.NODE_ENV === "production"
      ? "Database service unavailable"
      : `PostgreSQL connection failed (${err.code || "DB"}): ${err.message}. Check DATABASE_URL in backend/.env.`
    : status >= 500
    ? "Internal server error"
    : err.message;

  return res.status(status).json({
    error: message,
    serverId: env.SERVER_ID,
  });
});

module.exports = app;
