const { getDb } = require("../database");
const { formatSafeUser } = require("./authController");
const { sanitizeString, isValidPhone } = require("../utils/validators");

/**
 * GET /api/users/profile
 */
function getProfile(req, res) {
  return res.json({
    success: true,
    user: formatSafeUser(req.user),
  });
}

/**
 * PATCH /api/users/profile
 */
function updateProfile(req, res, next) {
  try {
    const db = getDb();
    const fullName =
      req.body.fullName !== undefined
        ? sanitizeString(req.body.fullName, 100)
        : req.user.full_name;
    const city =
      req.body.city !== undefined
        ? sanitizeString(req.body.city, 60)
        : req.user.city;
    const mobileNumber =
      req.body.mobileNumber !== undefined
        ? sanitizeString(req.body.mobileNumber, 20)
        : req.user.mobile_number;

    if (!fullName || fullName.length < 2) {
      return res.status(400).json({
        success: false,
        message: "Full name must be at least 2 characters.",
      });
    }

    if (mobileNumber && !isValidPhone(mobileNumber)) {
      return res.status(400).json({
        success: false,
        message: "Mobile number must be 10 digits.",
      });
    }

    if (mobileNumber) {
      const conflict = db
        .prepare("SELECT id FROM users WHERE mobile_number = ? AND id != ?")
        .get(mobileNumber, req.user.id);
      if (conflict) {
        return res.status(409).json({
          success: false,
          message: "This mobile number is already linked to another account.",
        });
      }
    }

    db.prepare(
      "UPDATE users SET full_name = ?, city = ?, mobile_number = ? WHERE id = ?"
    ).run(fullName, city || "Jaipur", mobileNumber || null, req.user.id);

    const updated = db
      .prepare(
        "SELECT id, full_name, email, mobile_number, role, city, created_at FROM users WHERE id = ?"
      )
      .get(req.user.id);

    req.session.user.fullName = updated.full_name;

    return res.json({
      success: true,
      message: "Profile updated successfully.",
      user: formatSafeUser(updated),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getProfile,
  updateProfile,
};
