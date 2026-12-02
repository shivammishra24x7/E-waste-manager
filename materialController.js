const { getDb } = require("../database");
const {
  sanitizeString,
  isValidCategory,
  VALID_CATEGORIES,
} = require("../utils/validators");

/**
 * GET /api/materials
 */
function listMaterials(req, res, next) {
  try {
    const db = getDb();
    const category = sanitizeString(req.query.category || "", 40);
    const search = sanitizeString(req.query.search || "", 80).toLowerCase();

    const conditions = [];
    const params = [];

    if (category && category !== "All") {
      if (!isValidCategory(category)) {
        return res.status(400).json({
          success: false,
          message: "Invalid material category.",
        });
      }
      conditions.push("category = ?");
      params.push(category);
    }

    if (search) {
      conditions.push("(LOWER(name) LIKE ? OR LOWER(description) LIKE ?)");
      params.push(`%${search}%`, `%${search}%`);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    const materials = db
      .prepare(
        `SELECT id, name, category, unit, icon, description, is_demo, created_at
         FROM materials
         ${whereClause}
         ORDER BY id ASC`
      )
      .all(...params);

    return res.json({
      success: true,
      categories: ["All", ...VALID_CATEGORIES],
      count: materials.length,
      materials,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listMaterials,
};
