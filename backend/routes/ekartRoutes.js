
/* ============================================================
   SPEED EXPRESS - EKART ROUTES
   File: backend/routes/ekartRoutes.js

   FEATURES:
   1. Create Ekart Shipment
   2. Track Ekart Shipment
   3. Cancel Ekart Shipment
   4. Get Ekart Shipping Label

   All routes require authentication.
============================================================ */

const express = require("express");

const router = express.Router();


/* ============================================================
   IMPORT EKART CONTROLLERS
============================================================ */

const {
  createEkartShipment,
  trackEkartShipment,
  cancelEkartShipment,
  getEkartLabel,
} = require("../controllers/ekartController");


/* ============================================================
   AUTHENTICATION MIDDLEWARE
============================================================ */

const { protect } = require("../middleware/authMiddleware");


/* ============================================================
   CREATE EKART SHIPMENT
   POST /api/ekart/create
============================================================ */

router.post(
  "/create",
  protect,
  createEkartShipment
);


/* ============================================================
   TRACK EKART SHIPMENT
   GET /api/ekart/track/:id
============================================================ */

router.get(
  "/track/:id",
  protect,
  trackEkartShipment
);


/* ============================================================
   CANCEL EKART SHIPMENT
   DELETE /api/ekart/cancel/:id
============================================================ */

router.delete(
  "/cancel/:id",
  protect,
  cancelEkartShipment
);


/* ============================================================
   GET EKART SHIPPING LABEL
   GET /api/ekart/label/:id
============================================================ */

router.get(
  "/label/:id",
  protect,
  getEkartLabel
);


/* ============================================================
   EXPORT ROUTER
============================================================ */

module.exports = router;
