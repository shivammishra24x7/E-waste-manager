const express = require("express");
const userController = require("../controllers/userController");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.get("/profile", requireAuth, userController.getProfile);
router.patch("/profile", requireAuth, userController.updateProfile);

module.exports = router;
