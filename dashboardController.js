const { getDb } = require("../database");
const { formatSafeUser } = require("./authController");

/**
 * GET /api/dashboard
 * Returns role-specific database statistics and records for the logged-in user.
 */
function getDashboard(req, res, next) {
  try {
    const db = getDb();
    const user = req.user;

    if (user.role === "seller") {
      const counts = db
        .prepare(
          `SELECT
             COUNT(*) AS totalRequests,
             SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pendingRequests,
             SUM(CASE WHEN status IN ('accepted', 'in_progress') THEN 1 ELSE 0 END) AS acceptedRequests,
             SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completedRequests
           FROM pickup_requests
           WHERE customer_id = ?`
        )
        .get(user.id);

      const requests = db
        .prepare(
          `SELECT pr.*, k.full_name AS kabadiwala_name, k.mobile_number AS kabadiwala_mobile
           FROM pickup_requests pr
           LEFT JOIN users k ON k.id = pr.assigned_kabadiwala_id
           WHERE pr.customer_id = ?
           ORDER BY pr.id DESC`
        )
        .all(user.id);

      return res.json({
        success: true,
        role: "seller",
        user: formatSafeUser(user),
        stats: {
          totalRequests: counts.totalRequests || 0,
          pendingRequests: counts.pendingRequests || 0,
          acceptedRequests: counts.acceptedRequests || 0,
          completedRequests: counts.completedRequests || 0,
        },
        requests,
      });
    }

    if (user.role === "kabadiwala") {
      const availableCount = db
        .prepare("SELECT COUNT(*) AS count FROM pickup_requests WHERE status = 'pending'")
        .get().count;

      const myCounts = db
        .prepare(
          `SELECT
             SUM(CASE WHEN status IN ('accepted', 'in_progress') THEN 1 ELSE 0 END) AS acceptedRequests,
             SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completedRequests,
             SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejectedRequests
           FROM pickup_requests
           WHERE assigned_kabadiwala_id = ?`
        )
        .get(user.id);

      const availableRequests = db
        .prepare(
          `SELECT * FROM pickup_requests
           WHERE status = 'pending'
           ORDER BY id DESC`
        )
        .all();

      const assignedRequests = db
        .prepare(
          `SELECT * FROM pickup_requests
           WHERE assigned_kabadiwala_id = ?
           ORDER BY id DESC`
        )
        .all(user.id);

      return res.json({
        success: true,
        role: "kabadiwala",
        user: formatSafeUser(user),
        stats: {
          availableRequests: availableCount || 0,
          acceptedRequests: myCounts.acceptedRequests || 0,
          completedRequests: myCounts.completedRequests || 0,
          rejectedRequests: myCounts.rejectedRequests || 0,
        },
        availableRequests,
        assignedRequests,
      });
    }

    // Big Recycler dashboard
    const materialStats = db
      .prepare("SELECT COUNT(*) AS totalMaterials FROM materials")
      .get();

    const cityStats = db
      .prepare("SELECT COUNT(DISTINCT city) AS totalCities FROM scrap_prices")
      .get();

    const collectorStats = db
      .prepare("SELECT COUNT(*) AS totalKabadiwalas FROM users WHERE role = 'kabadiwala'")
      .get();

    const pickupStats = db
      .prepare(
        `SELECT
           COUNT(*) AS totalPickups,
           SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pendingPickups,
           SUM(CASE WHEN status IN ('accepted', 'in_progress') THEN 1 ELSE 0 END) AS activePickups,
           SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completedPickups
         FROM pickup_requests`
      )
      .get();

    const categoryBreakdown = db
      .prepare(
        `SELECT material_category AS category, COUNT(*) AS requestCount
         FROM pickup_requests
         GROUP BY material_category
         ORDER BY requestCount DESC`
      )
      .all();

    const cityMaterials = db
      .prepare(
        `SELECT
           sp.id AS priceId,
           m.name,
           m.category,
           m.unit,
           m.icon,
           sp.city,
           sp.price_per_unit AS pricePerUnit,
           sp.last_updated AS lastUpdated
         FROM scrap_prices sp
         INNER JOIN materials m ON m.id = sp.material_id
         WHERE sp.city = ?
         ORDER BY m.id ASC`
      )
      .all(user.city || "Jaipur");

    const recentCollections = db
      .prepare(
        `SELECT
           pr.id,
           pr.request_code,
           pr.city,
           pr.locality,
           pr.material_category,
           pr.quantity,
           pr.status,
           pr.created_at,
           k.full_name AS kabadiwala_name
         FROM pickup_requests pr
         LEFT JOIN users k ON k.id = pr.assigned_kabadiwala_id
         ORDER BY pr.id DESC
         LIMIT 20`
      )
      .all();

    return res.json({
      success: true,
      role: "recycler",
      user: formatSafeUser(user),
      stats: {
        totalMaterials: materialStats.totalMaterials || 0,
        totalCities: cityStats.totalCities || 0,
        totalKabadiwalas: collectorStats.totalKabadiwalas || 0,
        totalPickups: pickupStats.totalPickups || 0,
        pendingPickups: pickupStats.pendingPickups || 0,
        activePickups: pickupStats.activePickups || 0,
        completedPickups: pickupStats.completedPickups || 0,
      },
      categoryBreakdown,
      materialsPreview: cityMaterials,
      recentCollections,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getDashboard,
};
