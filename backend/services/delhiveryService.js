
const axios = require("axios");

const getConfig = () => {
  if (process.env.DELHIVERY_ENABLED !== "true") {
    throw new Error("Delhivery integration is disabled.");
  }

  if (process.env.DELHIVERY_ENV !== "production") {
    throw new Error("Delhivery production environment is not configured.");
  }

  const baseURL = process.env.DELHIVERY_API_BASE_URL;
  const token = process.env.DELHIVERY_API_TOKEN;

  if (!baseURL || !token) {
    throw new Error("Delhivery API credentials are missing.");
  }

  return { baseURL, token };
};

const checkPincodeServiceability = async (pincode) => {
  const { baseURL, token } = getConfig();

  const response = await axios.get(
    `${baseURL.replace(/\/$/, "")}/c/api/pin-codes/json/`,
    {
      params: {
        filter_codes: pincode,
      },
      headers: {
        Authorization: `Token ${token}`,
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
      message: "No Delhivery serviceability information found.",
      data: response.data,
    };
  }

  const postalCode = deliveryCodes[0]?.postal_code || {};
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
    cod: postalCode.cash === "Y",
    pickup: postalCode.pickup === "Y",
    reversePickup: postalCode.repl === "Y",
    remarks,
  };
};

module.exports = {
  checkPincodeServiceability,
};
