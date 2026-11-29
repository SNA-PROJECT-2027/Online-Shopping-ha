const jwt = require("jsonwebtoken");
const env = require("../config/env");

function signToken(user) {
  const role = user.role || (user.is_admin ? "admin" : "customer");
  return jwt.sign(
    {
      sub: user.id,
      username: user.username || user.email,
      email: user.email,
      role,
      fullName: user.full_name,
    },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );
}

function extractToken(req) {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) {
    return header.slice(7).trim();
  }
  return null;
}

function authenticate(req, res, next) {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({ error: "Authentication required" });
  }
  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    req.user = payload;
    return next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

function optionalAuth(req, _res, next) {
  const token = extractToken(req);
  if (token) {
    try {
      req.user = jwt.verify(token, env.JWT_SECRET);
    } catch {
      // ignore invalid optional token
    }
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ error: "Admin access required" });
  }
  return next();
}

module.exports = {
  signToken,
  authenticate,
  optionalAuth,
  requireAdmin,
};
