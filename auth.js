const { getDb } = require("../database");

/**
 * Verify that the request has an active authenticated session.
 */
function requireAuth(req, res, next) {
  if (!req.session || !req.session.user || !req.session.user.id) {
    return res.status(401).json({
      success: false,
      message: "Authentication required. Please log in to continue.",
    });
  }

  try {
    const db = getDb();
    const user = db
      .prepare(
        "SELECT id, full_name, email, mobile_number, role, city, created_at FROM users WHERE id = ?"
      )
      .get(req.session.user.id);

    if (!user) {
      req.session.destroy(() => {});
      return res.status(401).json({
        success: false,
        message: "Session is no longer valid. Please log in again.",
      });
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Restrict route access to one or more specific user roles.
 */
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. This action requires one of the following roles: ${allowedRoles.join(", ")}.`,
      });
    }
    return next();
  };
}

module.exports = {
  requireAuth,
  requireRole,
};
