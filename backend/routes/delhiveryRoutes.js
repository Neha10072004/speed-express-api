
const express = require("express");
const router = express.Router();

const {
  checkPincode,
} = require("../controllers/delhiveryController");

router.get("/pincode", checkPincode);

module.exports = router;
