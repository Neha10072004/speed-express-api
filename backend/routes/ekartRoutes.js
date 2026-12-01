
const express = require("express");

const router = express.Router();

// ============================================================
// SPEED EXPRESS - EKART ROUTES
// File: backend/routes/ekartRoutes.js
// ============================================================

// CONTROLLER
const {
  createEkartShipment,
  trackEkartShipment,
  cancelEkartShipment,
  getEkartLabel,
} = require("../controllers/ekartController");

// AUTHENTICATION
const { protect } = require("../middleware/authMiddleware");

// ============================================================
// 1. CREATE EKART SHIPMENT
// POST /api/ekart/create
// ADMIN ONLY
// ============================================================

router.post(
  "/create",
  protect,
  createEkartShipment
);

// ============================================================
// 2. TRACK EKART SHIPMENT
// GET /api/ekart/track/:id
// ADMIN ONLY
// ============================================================

router.get(
  "/track/:id",
  protect,
  trackEkartShipment
);

// ============================================================
// 3. CANCEL EKART SHIPMENT
// DELETE /api/ekart/cancel/:id
// ADMIN ONLY
// ============================================================

router.delete(
  "/cancel/:id",
  protect,
  cancelEkartShipment
);

// ============================================================
// 4. VIEW / DOWNLOAD EKART SHIPPING LABEL
// GET /api/ekart/label/:id
// ADMIN ONLY
// ============================================================

router.get(
  "/label/:id",
  protect,
  getEkartLabel
);

// ============================================================
// EXPORT ROUTER
// ============================================================

module.exports = router;
