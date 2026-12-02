const { getDb } = require("../database");
const {
  sanitizeString,
  isValidCategory,
  VALID_CATEGORIES,
} = require("../utils/validators");

/**
 * GET /api/prices/cities
 */
function listCities(req, res, next) {
  try {
    const db = getDb();
    const rows = db
      .prepare(
        "SELECT city, locality FROM city_localities ORDER BY city ASC, id ASC"
      )
      .all();

    const cityMap = {};
    for (const row of rows) {
      if (!cityMap[row.city]) {
        cityMap[row.city] = [];
      }
      cityMap[row.city].push(row.locality);
    }

    return res.json({
      success: true,
      cities: Object.keys(cityMap),
      localitiesByCity: cityMap,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/prices
 */
function listPrices(req, res, next) {
  try {
    const db = getDb();
    const city = sanitizeString(req.query.city || "Jaipur", 60) || "Jaipur";
    const category = sanitizeString(req.query.category || "All", 40);
    const search = sanitizeString(req.query.search || "", 80).toLowerCase();

    const conditions = ["sp.city = ?"];
    const params = [city];

    if (category && category !== "All") {
      if (!isValidCategory(category)) {
        return res.status(400).json({
          success: false,
          message: "Invalid material category filter.",
        });
      }
      conditions.push("m.category = ?");
      params.push(category);
    }

    if (search) {
      conditions.push("(LOWER(m.name) LIKE ? OR LOWER(m.category) LIKE ?)");
      params.push(`%${search}%`, `%${search}%`);
    }

    const rows = db
      .prepare(
        `SELECT
           sp.id AS priceId,
           m.id AS materialId,
           m.name,
           m.category,
           m.unit,
           m.icon,
           m.description,
           sp.city,
           sp.price_per_unit AS pricePerUnit,
           sp.is_demo_rate AS isDemoRate,
           sp.last_updated AS lastUpdated
         FROM scrap_prices sp
         INNER JOIN materials m ON m.id = sp.material_id
         WHERE ${conditions.join(" AND ")}
         ORDER BY m.id ASC`
      )
      .all(...params);

    const latestRow = db
      .prepare(
        "SELECT MAX(last_updated) AS lastUpdated FROM scrap_prices WHERE city = ?"
      )
      .get(city);

    return res.json({
      success: true,
      city,
      categories: ["All", ...VALID_CATEGORIES],
      isDemonstrationData: true,
      disclaimer:
        "Demonstration rates for educational showcase. Actual market and bulk e-waste prices may vary.",
      lastUpdated: latestRow ? latestRow.lastUpdated : null,
      count: rows.length,
      prices: rows,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/prices/:id
 * Allows authenticated Big Recyclers to update a material's price in a city.
 */
function updatePrice(req, res, next) {
  try {
    const priceId = Number(req.params.id);
    const newPrice = Number(req.body.pricePerUnit);

    if (!Number.isInteger(priceId) || priceId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid price ID.",
      });
    }

    if (!Number.isFinite(newPrice) || newPrice < 0 || newPrice > 1000000) {
      return res.status(400).json({
        success: false,
        message: "Price per unit must be a valid non-negative number.",
      });
    }

    const db = getDb();
    const existing = db
      .prepare("SELECT id FROM scrap_prices WHERE id = ?")
      .get(priceId);
    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Scrap price record not found.",
      });
    }

    const nowIso = new Date().toISOString().slice(0, 19).replace("T", " ");
    db.prepare(
      "UPDATE scrap_prices SET price_per_unit = ?, is_demo_rate = 0, last_updated = ? WHERE id = ?"
    ).run(Math.round(newPrice * 100) / 100, nowIso, priceId);

    const updated = db
      .prepare(
        `SELECT sp.id AS priceId, m.name, m.category, m.unit, sp.city, sp.price_per_unit AS pricePerUnit, sp.last_updated AS lastUpdated
         FROM scrap_prices sp
         INNER JOIN materials m ON m.id = sp.material_id
         WHERE sp.id = ?`
      )
      .get(priceId);

    return res.json({
      success: true,
      message: "Price updated successfully.",
      price: updated,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listCities,
  listPrices,
  updatePrice,
};
