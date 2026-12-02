const crypto = require("crypto");
const { getDb } = require("../database");
const {
  sanitizeString,
  isValidCategory,
  isValidPhone,
  isValidPickupStatus,
} = require("../utils/validators");

function generateRequestCode() {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `WM-${year}-${suffix}`;
}

/**
 * POST /api/pickups
 * Public or authenticated Waste Seller pickup booking.
 */
function createPickup(req, res, next) {
  try {
    const customerName = sanitizeString(req.body.customerName || req.body.name, 100);
    const phoneNumber = sanitizeString(req.body.phoneNumber || req.body.phone, 20);
    const city = sanitizeString(req.body.city || "Jaipur", 60) || "Jaipur";
    const locality = sanitizeString(req.body.locality, 120);
    const materialCategory = sanitizeString(
      req.body.materialCategory || req.body.category,
      40
    );
    const quantity = sanitizeString(req.body.quantity || "", 80);
    const notes = sanitizeString(req.body.notes || "", 300);

    if (!customerName || customerName.length < 2) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid customer name.",
      });
    }

    if (!isValidPhone(phoneNumber)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 10-digit phone number.",
      });
    }

    if (!locality || locality.length < 2) {
      return res.status(400).json({
        success: false,
        message: "Please enter your locality or area.",
      });
    }

    if (!isValidCategory(materialCategory)) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid material category.",
      });
    }

    const db = getDb();
    const customerId =
      req.session && req.session.user && req.session.user.id
        ? req.session.user.id
        : null;

    const requestCode = generateRequestCode();
    const nowIso = new Date().toISOString().slice(0, 19).replace("T", " ");

    const result = db
      .prepare(
        `INSERT INTO pickup_requests (
           request_code, customer_id, customer_name, phone_number,
           city, locality, material_category, quantity, notes, status, is_demo, created_at, updated_at
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0, ?, ?)`
      )
      .run(
        requestCode,
        customerId,
        customerName,
        phoneNumber,
        city,
        locality,
        materialCategory,
        quantity,
        notes,
        nowIso,
        nowIso
      );

    const created = db
      .prepare("SELECT * FROM pickup_requests WHERE id = ?")
      .get(result.lastInsertRowid);

    return res.status(201).json({
      success: true,
      message: `Pickup request booked successfully (Request ID: ${created.request_code}).`,
      pickup: created,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/pickups
 * Role-scoped listing of pickup requests.
 */
function listPickups(req, res, next) {
  try {
    const db = getDb();
    const statusFilter = sanitizeString(req.query.status || "", 30);
    const cityFilter = sanitizeString(req.query.city || "", 60);

    if (statusFilter && !isValidPickupStatus(statusFilter)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status filter.",
      });
    }

    const conditions = [];
    const params = [];

    if (req.user.role === "seller") {
      conditions.push("pr.customer_id = ?");
      params.push(req.user.id);
    } else if (req.user.role === "kabadiwala") {
      conditions.push("(pr.status = 'pending' OR pr.assigned_kabadiwala_id = ?)");
      params.push(req.user.id);
    }
    // Big Recycler sees all collection requests for operational visibility.

    if (statusFilter) {
      conditions.push("pr.status = ?");
      params.push(statusFilter);
    }

    if (cityFilter) {
      conditions.push("pr.city = ?");
      params.push(cityFilter);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    const rows = db
      .prepare(
        `SELECT
           pr.*,
           k.full_name AS kabadiwala_name,
           k.mobile_number AS kabadiwala_mobile
         FROM pickup_requests pr
         LEFT JOIN users k ON k.id = pr.assigned_kabadiwala_id
         ${whereClause}
         ORDER BY pr.id DESC`
      )
      .all(...params);

    return res.json({
      success: true,
      count: rows.length,
      pickups: rows,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/pickups/:id
 */
function getPickupById(req, res, next) {
  try {
    const pickupId = Number(req.params.id);
    if (!Number.isInteger(pickupId) || pickupId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid pickup request ID.",
      });
    }

    const db = getDb();
    const pickup = db
      .prepare(
        `SELECT
           pr.*,
           k.full_name AS kabadiwala_name,
           k.mobile_number AS kabadiwala_mobile
         FROM pickup_requests pr
         LEFT JOIN users k ON k.id = pr.assigned_kabadiwala_id
         WHERE pr.id = ?`
      )
      .get(pickupId);

    if (!pickup) {
      return res.status(404).json({
        success: false,
        message: "Pickup request not found.",
      });
    }

    if (req.user.role === "seller" && pickup.customer_id !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to view this pickup request.",
      });
    }

    if (
      req.user.role === "kabadiwala" &&
      pickup.status !== "pending" &&
      pickup.assigned_kabadiwala_id !== req.user.id
    ) {
      return res.status(403).json({
        success: false,
        message: "This request is assigned to another collector.",
      });
    }

    return res.json({
      success: true,
      pickup,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/pickups/:id/status
 * Allows Kabadiwalas to accept/reject available requests and update assigned request statuses,
 * and allows Waste Sellers to cancel their own pending requests.
 */
function updatePickupStatus(req, res, next) {
  try {
    const pickupId = Number(req.params.id);
    const nextStatus = sanitizeString(req.body.status || "", 30).toLowerCase();

    if (!Number.isInteger(pickupId) || pickupId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid pickup request ID.",
      });
    }

    if (!isValidPickupStatus(nextStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid target status.",
      });
    }

    const db = getDb();
    const pickup = db
      .prepare("SELECT * FROM pickup_requests WHERE id = ?")
      .get(pickupId);

    if (!pickup) {
      return res.status(404).json({
        success: false,
        message: "Pickup request not found.",
      });
    }

    const nowIso = new Date().toISOString().slice(0, 19).replace("T", " ");

    if (req.user.role === "seller") {
      if (pickup.customer_id !== req.user.id) {
        return res.status(403).json({
          success: false,
          message: "You can only update your own pickup requests.",
        });
      }
      if (pickup.status !== "pending" || nextStatus !== "cancelled") {
        return res.status(400).json({
          success: false,
          message: "Sellers can only cancel their own pending pickup requests.",
        });
      }

      db.prepare(
        "UPDATE pickup_requests SET status = 'cancelled', updated_at = ? WHERE id = ?"
      ).run(nowIso, pickupId);
    } else if (req.user.role === "kabadiwala") {
      if (pickup.status === "pending" && (nextStatus === "accepted" || nextStatus === "rejected")) {
        const result = db
          .prepare(
            `UPDATE pickup_requests
             SET status = ?, assigned_kabadiwala_id = ?, updated_at = ?
             WHERE id = ? AND status = 'pending'`
          )
          .run(nextStatus, req.user.id, nowIso, pickupId);

        if (result.changes === 0) {
          return res.status(409).json({
            success: false,
            message: "This request has already been claimed or updated.",
          });
        }
      } else if (pickup.assigned_kabadiwala_id === req.user.id) {
        const allowedTransitions = {
          accepted: ["in_progress", "completed", "rejected"],
          in_progress: ["completed"],
        };
        const allowed = allowedTransitions[pickup.status] || [];
        if (!allowed.includes(nextStatus)) {
          return res.status(400).json({
            success: false,
            message: `Cannot change status from '${pickup.status}' to '${nextStatus}'.`,
          });
        }

        db.prepare(
          "UPDATE pickup_requests SET status = ?, updated_at = ? WHERE id = ?"
        ).run(nextStatus, nowIso, pickupId);
      } else {
        return res.status(403).json({
          success: false,
          message: "You can only manage pending requests or requests assigned to you.",
        });
      }
    } else {
      return res.status(403).json({
        success: false,
        message: "Only Kabadiwalas or request owners can update pickup status.",
      });
    }

    const updated = db
      .prepare(
        `SELECT pr.*, k.full_name AS kabadiwala_name
         FROM pickup_requests pr
         LEFT JOIN users k ON k.id = pr.assigned_kabadiwala_id
         WHERE pr.id = ?`
      )
      .get(pickupId);

    return res.json({
      success: true,
      message: `Pickup request ${updated.request_code} updated to '${updated.status}'.`,
      pickup: updated,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createPickup,
  listPickups,
  getPickupById,
  updatePickupStatus,
};
