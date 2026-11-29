const express = require("express");
const bcrypt = require("bcryptjs");
const { queryWrite, queryRead } = require("../config/db");
const { signToken, authenticate } = require("../middleware/auth");
const { serializeUser } = require("../utils/serializers");

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function registerHandler(req, res, next) {
  try {
    const fullName = String(req.body.fullName || req.body.full_name || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const rawUsername = String(req.body.username || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (fullName.length < 2) {
      return res.status(400).json({ error: "Full name must be at least 2 characters." });
    }
    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({ error: "Please enter a valid email address." });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters." });
    }

    const username = rawUsername || email;
    const existing = await queryWrite(
      "SELECT id FROM users WHERE LOWER(email) = $1 OR LOWER(username) = $2",
      [email, username]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: "An account with this email or username already exists." });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const { rows } = await queryWrite(
      `INSERT INTO users (username, full_name, email, password_hash, role, is_admin)
       VALUES ($1, $2, $3, $4, 'customer', false)
       RETURNING id, username, full_name, email, role, is_admin, preferred_language, shipping_address, created_at`,
      [username, fullName, email, passwordHash]
    );

    const userRow = rows[0];
    const token = signToken(userRow);
    return res.status(201).json({ token, user: serializeUser(userRow) });
  } catch (err) {
    return next(err);
  }
}

async function loginHandler(req, res, next) {
  try {
    const identifier = String(req.body.email || req.body.username || "")
      .trim()
      .toLowerCase();
    const password = String(req.body.password || "");

    if (!identifier || !password) {
      return res.status(400).json({ error: "Email/username and password are required." });
    }

    const { rows } = await queryWrite(
      `SELECT id, username, full_name, email, password_hash, role, is_admin,
              preferred_language, shipping_address, created_at
       FROM users
       WHERE LOWER(email) = $1 OR LOWER(username) = $1
       LIMIT 1`,
      [identifier]
    );

    const userRow = rows[0];
    if (!userRow) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const isValid = await bcrypt.compare(password, userRow.password_hash);
    if (!isValid) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    const token = signToken(userRow);
    return res.status(200).json({ token, user: serializeUser(userRow) });
  } catch (err) {
    return next(err);
  }
}

router.post("/register", registerHandler);
router.post("/login", loginHandler);

router.get("/me", authenticate, async (req, res, next) => {
  try {
    const { rows } = await queryRead(
      `SELECT id, username, full_name, email, role, is_admin, preferred_language, shipping_address, created_at
       FROM users
       WHERE id = $1`,
      [req.user.sub]
    );

    if (!rows[0]) {
      return res.status(404).json({ error: "User not found." });
    }
    return res.json({ user: serializeUser(rows[0]) });
  } catch (err) {
    return next(err);
  }
});

router.put("/me", authenticate, async (req, res, next) => {
  try {
    const fullName =
      req.body.fullName !== undefined ? String(req.body.fullName).trim() : undefined;
    const preferredLanguage =
      req.body.preferredLanguage !== undefined
        ? String(req.body.preferredLanguage).toUpperCase()
        : undefined;
    const shippingAddress =
      req.body.shippingAddress !== undefined ? req.body.shippingAddress : undefined;

    if (fullName !== undefined && fullName.length < 2) {
      return res.status(400).json({ error: "Full name must be at least 2 characters." });
    }

    const allowedLangs = new Set(["ENG", "ESP", "SVE"]);
    if (preferredLanguage !== undefined && !allowedLangs.has(preferredLanguage)) {
      return res.status(400).json({ error: "Unsupported language code." });
    }

    const { rows } = await queryWrite(
      `UPDATE users
       SET full_name = COALESCE($1, full_name),
           preferred_language = COALESCE($2, preferred_language),
           shipping_address = COALESCE($3::jsonb, shipping_address),
           updated_at = NOW()
       WHERE id = $4
       RETURNING id, username, full_name, email, role, is_admin, preferred_language, shipping_address, created_at`,
      [
        fullName || null,
        preferredLanguage || null,
        shippingAddress ? JSON.stringify(shippingAddress) : null,
        req.user.sub,
      ]
    );

    if (!rows[0]) {
      return res.status(404).json({ error: "User not found." });
    }

    return res.json({ user: serializeUser(rows[0]) });
  } catch (err) {
    return next(err);
  }
});

router.post("/logout", (_req, res) => {
  res.json({ ok: true, message: "Stateless session cleared on client." });
});

module.exports = router;
module.exports.registerHandler = registerHandler;
module.exports.loginHandler = loginHandler;
