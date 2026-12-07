
const {
  checkPincodeServiceability,
} = require("../services/delhiveryService");

const checkPincode = async (req, res) => {
  try {
    const pincode = String(req.query.pincode || "").trim();

    if (!/^\d{6}$/.test(pincode)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid 6-digit pincode.",
      });
    }

    const result = await checkPincodeServiceability(pincode);

    return res.status(200).json(result);
  } catch (error) {
    console.error(
      "Delhivery pincode API error:",
      error.response?.data || error.message
    );

    return res.status(error.response?.status || 500).json({
      success: false,
      message: "Delhivery pincode serviceability request failed.",
      details: error.response?.data || null,
    });
  }
};

module.exports = { checkPincode };
