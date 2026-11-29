const { Pool } = require("pg");
const env = require("./env");

const TRANSIENT_PG_CODES = new Set([
  "57P01", // admin_shutdown (Patroni switchover)
  "57P02", // crash_shutdown
  "57P03", // cannot_connect_now
  "08001", // sqlclient_unable_to_establish_sqlconnection
  "08003", // connection_does_not_exist
  "08004", // sqlserver_rejected_establishment_of_sqlconnection
  "08006", // connection_failure
  "08P01", // protocol_violation (PgBouncer reset during failover)
  "25006", // read_only_sql_transaction (during HAProxy primary switch)
  "40001", // serialization_failure
  "40P01", // deadlock_detected
]);

const TRANSIENT_NODE_ERRORS = new Set([
  "ECONNRESET",
  "ECONNREFUSED",
  "ECONNABORTED",
  "ETIMEDOUT",
  "EPIPE",
  "EAI_AGAIN",
  "ENOTFOUND",
]);

function buildPoolConfig(connectionString) {
  return {
    connectionString,
    max: env.DB_POOL_MAX,
    idleTimeoutMillis: env.DB_IDLE_TIMEOUT_MS,
    connectionTimeoutMillis: env.DB_CONNECTION_TIMEOUT_MS,
    ssl: env.DB_SSL ? { rejectUnauthorized: false } : false,
  };
}

// Primary pool -> PgBouncer :6432 (shopdb -> HAProxy #2 :5000 Patroni primary)
const writePool = new Pool(buildPoolConfig(env.DATABASE_URL));

// Optional read replica pool -> PgBouncer :6432 (shopdb_ro -> HAProxy #2 :5001 Patroni replica)
const hasDedicatedReadPool = Boolean(
  env.DATABASE_READ_URL && env.DATABASE_READ_URL !== env.DATABASE_URL
);
const readPool = hasDedicatedReadPool
  ? new Pool(buildPoolConfig(env.DATABASE_READ_URL))
  : writePool;

writePool.on("error", (err) => {
  console.error(`[${env.SERVER_ID}] Primary DB pool error:`, err.message);
});

if (hasDedicatedReadPool) {
  readPool.on("error", (err) => {
    console.error(`[${env.SERVER_ID}] Read replica DB pool error:`, err.message);
  });
}

function isTransientError(err) {
  if (!err) return false;
  const msg = typeof err.message === "string" ? err.message.toLowerCase() : "";
  return (
    TRANSIENT_PG_CODES.has(err.code) ||
    TRANSIENT_NODE_ERRORS.has(err.code) ||
    msg.includes("read-only") ||
    msg.includes("pgbouncer cannot connect") ||
    msg.includes("cannot connect to server") ||
    msg.includes("server closed the connection") ||
    msg.includes("connection terminated") ||
    msg.includes("query_wait_timeout")
  );
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Executes a query with capped exponential backoff on transient Patroni/HAProxy failover errors.
 */
async function executeWithRetry(pool, text, params = [], attempts = 4) {
  let lastError;
  for (let i = 0; i <= attempts; i += 1) {
    try {
      return await pool.query(text, params);
    } catch (err) {
      lastError = err;
      if (i < attempts && isTransientError(err)) {
        await delay(Math.min(200 * (i + 1), 1200));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

/**
 * Run write or strongly-consistent query against primary pool (PgBouncer / HAProxy #2 :5000).
 */
function queryWrite(text, params = []) {
  return executeWithRetry(writePool, text, params);
}

/**
 * Run read-only query against replica pool if configured (shopdb_ro / HAProxy #2 :5001),
 * falling back to primary pool if replica is unreachable or promoted.
 */
async function queryRead(text, params = []) {
  if (!hasDedicatedReadPool) {
    return executeWithRetry(writePool, text, params);
  }
  try {
    return await executeWithRetry(readPool, text, params, 1);
  } catch (err) {
    if (isTransientError(err)) {
      return executeWithRetry(writePool, text, params, 2);
    }
    throw err;
  }
}

/**
 * Execute an atomic transaction on the primary write pool.
 * Safe for PgBouncer transaction pooling (no session state leaked) and retries
 * cleanly when HAProxy cuts a stale socket during Patroni failover.
 */
async function withTransaction(callback, attempts = 2) {
  let lastError;
  for (let attempt = 0; attempt <= attempts; attempt += 1) {
    let client;
    let releaseErr;
    try {
      client = await writePool.connect();
      await client.query("BEGIN");
      const result = await callback(client);
      await client.query("COMMIT");
      return result;
    } catch (err) {
      lastError = err;
      if (client) {
        try {
          await client.query("ROLLBACK");
        } catch (rbErr) {
          releaseErr = rbErr;
        }
      }
      const transient = !err.status && isTransientError(err);
      if (transient) {
        releaseErr = err;
      }
      if (transient && attempt < attempts) {
        await delay(250 * (attempt + 1));
        continue;
      }
      throw err;
    } finally {
      if (client) {
        client.release(releaseErr);
      }
    }
  }
  throw lastError;
}

async function probePool(pool) {
  const start = Date.now();
  const res = await pool.query(
    "SELECT inet_server_addr()::text AS node_addr, inet_server_port() AS node_port, pg_is_in_recovery() AS in_recovery"
  );
  return {
    connected: true,
    latencyMs: Date.now() - start,
    nodeAddr: res.rows[0]?.node_addr || "local",
    nodePort: res.rows[0]?.node_port || null,
    inRecovery: Boolean(res.rows[0]?.in_recovery),
  };
}

async function checkDbHealth() {
  const primary = await probePool(writePool).catch((err) => ({
    connected: false,
    error: err.message,
  }));

  const replica = hasDedicatedReadPool
    ? await probePool(readPool).catch((err) => ({
        connected: false,
        error: err.message,
      }))
    : {
        configured: false,
        connected: primary.connected,
        fallbackToPrimary: true,
      };

  return { primary, replica };
}

async function closePools() {
  await writePool.end();
  if (hasDedicatedReadPool) {
    await readPool.end();
  }
}

module.exports = {
  writePool,
  readPool,
  hasDedicatedReadPool,
  isTransientError,
  queryWrite,
  queryRead,
  withTransaction,
  checkDbHealth,
  closePools,
};
