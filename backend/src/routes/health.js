const express = require("express");
const os = require("os");
const env = require("../config/env");
const { checkDbHealth, hasDedicatedReadPool } = require("../config/db");

const router = express.Router();

async function handleReadinessHealth(_req, res) {
  const db = await checkDbHealth();
  const healthy = db.primary.connected;
  return res.status(healthy ? 200 : 503).json({
    status: healthy ? "ok" : "degraded",
    service: "xiv-ecommerce-api",
    serverId: env.SERVER_ID,
    uptimeSeconds: Math.round(process.uptime()),
    db: {
      primary: db.primary,
      replica: db.replica,
    },
    timestamp: new Date().toISOString(),
  });
}

// HAProxy #1 health check endpoint: GET /health
router.get("/health", handleReadinessHealth);
router.get("/api/health", handleReadinessHealth);

// Lightweight ping endpoint used by infrastructure scripts (up.sh / restore-node.sh / LB tests)
router.get("/api/ping", (_req, res) => {
  res.status(200).json({
    ok: true,
    server: env.SERVER_ID,
    serverId: env.SERVER_ID,
    ts: new Date().toISOString(),
  });
});

// Pure process liveness probe (no DB roundtrip)
router.get("/health/live", (_req, res) => {
  res.status(200).json({
    status: "alive",
    serverId: env.SERVER_ID,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

router.get("/health/ready", handleReadinessHealth);

// Distributed topology inspector (shows App Server + Primary/Replica Postgres node)
router.get("/api/topology", async (req, res) => {
  const db = await checkDbHealth();
  res.status(db.primary.connected ? 200 : 503).json({
    appServer: {
      serverId: env.SERVER_ID,
      hostname: os.hostname(),
      port: env.PORT,
      pid: process.pid,
      uptimeSeconds: Math.round(process.uptime()),
      clientIp: req.ip,
      forwardedFor: req.headers["x-forwarded-for"] || null,
    },
    database: {
      pgbouncerOrPrimary: db.primary,
      readReplica: {
        dedicatedUrlConfigured: hasDedicatedReadPool,
        ...db.replica,
      },
    },
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;
