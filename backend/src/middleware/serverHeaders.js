const env = require("../config/env");

function serverHeaders(req, res, next) {
  res.setHeader("X-App-Server", env.SERVER_ID);
  if (req.path.startsWith("/api") || req.path.startsWith("/health")) {
    res.setHeader("Cache-Control", "no-store");
  }
  next();
}

module.exports = { serverHeaders };
