const express = require("express");
const priceController = require("../controllers/priceController");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();

router.get("/cities", priceController.listCities);
router.get("/", priceController.listPrices);
router.patch("/:id", requireAuth, requireRole("recycler"), priceController.updatePrice);

module.exports = router;
