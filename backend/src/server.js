const env = require("./config/env");
const app = require("./app");
const { closePools } = require("./config/db");
const { initDatabase } = require("./db/init");

let server;
let retryTimer = null;
let shuttingDown = false;

function scheduleInitRetry(attempt = 1, maxAttempts = 30) {
  if (shuttingDown || attempt > maxAttempts) return;
  retryTimer = setTimeout(async () => {
    try {
      await initDatabase();
      console.log(`[${env.SERVER_ID}] Deferred database initialization succeeded.`);
    } catch (err) {
      console.warn(
        `[${env.SERVER_ID}] DB init retry ${attempt}/${maxAttempts} (${err.code || "ERR"}): ${err.message}`
      );
      scheduleInitRetry(attempt + 1, maxAttempts);
    }
  }, 3000);
  retryTimer.unref();
}

async function start() {
  if (env.AUTO_INIT_DB) {
    try {
      await initDatabase();
    } catch (err) {
      console.error(
        `[${env.SERVER_ID}] Database initialization warning (${err.code || "ERR"}): ${err.message}`
      );
      console.error(
        `[${env.SERVER_ID}] Server will start and retry DB initialization until PostgreSQL/PgBouncer is ready.`
      );
      scheduleInitRetry();
    }
  }

  server = app.listen(env.PORT, "0.0.0.0", () => {
    console.log(
      `[${env.SERVER_ID}] XIV E-Commerce API listening on port ${env.PORT} (${env.NODE_ENV})`
    );
  });
}

async function shutdown(signal) {
  shuttingDown = true;
  if (retryTimer) clearTimeout(retryTimer);
  console.log(`[${env.SERVER_ID}] Received ${signal}, draining connections...`);
  if (server) {
    server.close(async () => {
      await closePools().catch(() => {});
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  } else {
    await closePools().catch(() => {});
    process.exit(0);
  }
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

start();
