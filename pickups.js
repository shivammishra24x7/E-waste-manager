const express = require("express");
const pickupController = require("../controllers/pickupController");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();

router.post("/", pickupController.createPickup);
router.get("/", requireAuth, pickupController.listPickups);
router.get("/:id", requireAuth, pickupController.getPickupById);
router.patch(
  "/:id/status",
  requireAuth,
  requireRole("kabadiwala", "seller"),
  pickupController.updatePickupStatus
);

module.exports = router;
