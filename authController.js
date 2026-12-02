const bcrypt = require("bcrypt");
const { getDb } = require("../database");
const {
  sanitizeString,
  parseIdentifier,
  isValidRole,
} = require("../utils/validators");

const ROLE_LABELS = {
  seller: "Waste Seller",
  kabadiwala: "Kabadiwala",
  recycler: "Big Recycler",
};

function formatSafeUser(user) {
  return {
    id: user.id,
    fullName: user.full_name,
    email: user.email,
    mobileNumber: user.mobile_number,
    role: user.role,
    roleLabel: ROLE_LABELS[user.role] || user.role,
    city: user.city,
    createdAt: user.created_at,
  };
}

/**
 * POST /api/auth/register
 */
async function register(req, res, next) {
  try {
    const fullName = sanitizeString(req.body.fullName || req.body.name, 100);
    const identifierRaw = req.body.identifier || req.body.email || req.body.mobileNumber;
    const password = typeof req.body.password === "string" ? req.body.password : "";
    const role = sanitizeString(req.body.role || "seller", 30).toLowerCase();
    const city = sanitizeString(req.body.city || "Jaipur", 60) || "Jaipur";

    if (!fullName || fullName.length < 2) {
      return res.status(400).json({
        success: false,
        message: "Please enter your full name (minimum 2 characters).",
      });
    }

    const parsedId = parseIdentifier(identifierRaw);
    if (!parsedId.valid) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address or 10-digit mobile number.",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters long.",
      });
    }

    if (!isValidRole(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user role selected.",
      });
    }

    const db = getDb();
    const existing =
      parsedId.type === "email"
        ? db.prepare("SELECT id FROM users WHERE LOWER(email) = LOWER(?)").get(parsedId.value)
        : db.prepare("SELECT id FROM users WHERE mobile_number = ?").get(parsedId.value);

    if (existing) {
      return res.status(409).json({
        success: false,
        message: "An account with this email or mobile number already exists.",
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const emailVal = parsedId.type === "email" ? parsedId.value : null;
    const mobileVal = parsedId.type === "mobile" ? parsedId.value : null;

    const result = db
      .prepare(
        `INSERT INTO users (full_name, email, mobile_number, password_hash, role, city, is_demo)
         VALUES (?, ?, ?, ?, ?, ?, 0)`
      )
      .run(fullName, emailVal, mobileVal, passwordHash, role, city);

    const newUser = db
      .prepare(
        "SELECT id, full_name, email, mobile_number, role, city, created_at FROM users WHERE id = ?"
      )
      .get(result.lastInsertRowid);

    req.session.regenerate((regenErr) => {
      if (regenErr) return next(regenErr);
      req.session.user = {
        id: newUser.id,
        role: newUser.role,
        fullName: newUser.full_name,
      };
      req.session.save((saveErr) => {
        if (saveErr) return next(saveErr);
        return res.status(201).json({
          success: true,
          message: "Account created successfully.",
          user: formatSafeUser(newUser),
        });
      });
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/auth/login
 */
async function login(req, res, next) {
  try {
    const identifierRaw = req.body.identifier || req.body.email || req.body.mobileNumber;
    const password = typeof req.body.password === "string" ? req.body.password : "";
    const selectedRole = req.body.role
      ? sanitizeString(req.body.role, 30).toLowerCase()
      : "";

    const parsedId = parseIdentifier(identifierRaw);
    if (!parsedId.valid) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address or 10-digit mobile number.",
      });
    }

    if (!password) {
      return res.status(400).json({
        success: false,
        message: "Password is required.",
      });
    }

    const db = getDb();
    const user =
      parsedId.type === "email"
        ? db.prepare("SELECT * FROM users WHERE LOWER(email) = LOWER(?)").get(parsedId.value)
        : db.prepare("SELECT * FROM users WHERE mobile_number = ?").get(parsedId.value);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email/mobile number or password.",
      });
    }

    const passwordMatches = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: "Invalid email/mobile number or password.",
      });
    }

    if (selectedRole && isValidRole(selectedRole) && user.role !== selectedRole) {
      return res.status(403).json({
        success: false,
        message: `This account is registered as ${ROLE_LABELS[user.role]}. Please log in under the ${ROLE_LABELS[user.role]} option.`,
      });
    }

    req.session.regenerate((regenErr) => {
      if (regenErr) return next(regenErr);
      req.session.user = {
        id: user.id,
        role: user.role,
        fullName: user.full_name,
      };
      req.session.save((saveErr) => {
        if (saveErr) return next(saveErr);
        return res.json({
          success: true,
          message: `Welcome, ${user.full_name}! Login successful.`,
          user: formatSafeUser(user),
        });
      });
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/auth/logout
 */
function logout(req, res, next) {
  if (!req.session) {
    res.clearCookie("wm.sid");
    return res.json({ success: true, message: "Logged out." });
  }
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie("wm.sid");
    return res.json({ success: true, message: "Logged out successfully." });
  });
}

/**
 * GET /api/auth/me
 */
function me(req, res, next) {
  try {
    if (!req.session || !req.session.user || !req.session.user.id) {
      return res.json({
        success: true,
        authenticated: false,
        user: null,
      });
    }

    const db = getDb();
    const user = db
      .prepare(
        "SELECT id, full_name, email, mobile_number, role, city, created_at FROM users WHERE id = ?"
      )
      .get(req.session.user.id);

    if (!user) {
      return res.json({
        success: true,
        authenticated: false,
        user: null,
      });
    }

    return res.json({
      success: true,
      authenticated: true,
      user: formatSafeUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  register,
  login,
  logout,
  me,
  formatSafeUser,
  ROLE_LABELS,
};
