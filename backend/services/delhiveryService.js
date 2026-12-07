
const axios = require("axios");

const getConfig = () => {
  if (process.env.DELHIVERY_ENABLED !== "true") {
    throw new Error("Delhivery integration is disabled.");
  }

  const env = process.env.DELHIVERY_ENV;
  
  const allowedEnvironments = {
    staging: "https://staging-express.delhivery.com",
    production: "https://track.delhivery.com",
  };

  if (!allowedEnvironments[env]) {
    throw new Error("Invalid Delhivery environment.");
  }

  const baseURL =
    process.env.DELHIVERY_API_BASE_URL ||
    allowedEnvironments[env];

  if (baseURL.replace(/\/$/, "") !== allowedEnvironments[env]) {
    throw new Error("Delhivery API URL does not match environment.");
  }

  const token = process.env.DELHIVERY_API_TOKEN;

  if (!token) {
    throw new Error("Delhivery API token is missing.");
  }

  return { baseURL, token };
};

const checkPincodeServiceability = async (pincode) => {
  const { baseURL, token } = getConfig();

  const response = await axios.get(
    `${baseURL}/c/api/pin-codes/json/`,
    {
      params: { filter_codes: pincode },
      headers: {
        Authorization: `Token ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      timeout: 20000,
    }
  );

  const deliveryCodes = response.data?.delivery_codes || [];

  if (!deliveryCodes.length) {
    return {
      success: true,
      found: false,
      serviceable: false,
      message: "No serviceability information found.",
    };
  }

  const postalCode = deliveryCodes[0].postal_code || {};
  const remarks = String(postalCode.remarks || "").trim();

  return {
    success: true,
    found: true,
    serviceable: remarks === "",
    pincode: String(postalCode.pin || pincode),
    city: postalCode.city || "",
    district: postalCode.district || "",
    state: postalCode.state_code || "",
    prepaid: postalCode.pre_paid === "Y",
    cod: postalCode.cod === "Y" || postalCode.cash === "Y",
    pickup: postalCode.pickup === "Y",
    reversePickup: postalCode.repl === "Y",
    remarks,
  };
};

module.exports = { checkPincodeServiceability };
