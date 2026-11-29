const os = require("os");
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });

const parseBool = (value, defaultValue = false) => {
  if (value === undefined || value === null || value === "") return defaultValue;
  return String(value).toLowerCase() === "true";
};

const env = {
  PORT: parseInt(process.env.PORT || "3000", 10),
  NODE_ENV: process.env.NODE_ENV || "development",
  SERVER_ID: process.env.SERVER_ID || process.env.HOSTNAME || os.hostname() || "app-server-1",
  CORS_ORIGIN: process.env.CORS_ORIGIN || "*",
  DATABASE_URL:
    process.env.DATABASE_URL ||
    `postgres://${process.env.PGUSER || "postgres"}:${process.env.PGPASSWORD || "postgres"}@${
      process.env.PGHOST || "localhost"
    }:${process.env.PGPORT || "5432"}/${process.env.PGDATABASE || "ecommerce"}`,
  DATABASE_READ_URL: process.env.DATABASE_READ_URL || "",
  DB_POOL_MAX: parseInt(process.env.DB_POOL_MAX || "10", 10),
  DB_IDLE_TIMEOUT_MS: parseInt(process.env.DB_IDLE_TIMEOUT_MS || "30000", 10),
  DB_CONNECTION_TIMEOUT_MS: parseInt(process.env.DB_CONNECTION_TIMEOUT_MS || "5000", 10),
  DB_SSL: parseBool(process.env.DB_SSL, false),
  AUTO_INIT_DB: parseBool(process.env.AUTO_INIT_DB, true),
  JWT_SECRET: process.env.JWT_SECRET || "xiv-vogue-dev-secret-change-in-production",
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "7d",
};

module.exports = env;
