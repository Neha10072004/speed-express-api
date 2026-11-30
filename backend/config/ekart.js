
const requiredConfig = [
  "EKART_BASE_URL",
  "EKART_CLIENT_ID",
  "EKART_API_USERNAME",
  "EKART_API_PASSWORD",
];

const ekartConfig = {
  enabled: process.env.EKART_ENABLED === "true",

  baseUrl: (
    process.env.EKART_BASE_URL ||
    "https://app.elite.ekartlogistics.in"
  ).replace(/\/+$/, ""),

  clientId: process.env.EKART_CLIENT_ID,

  username: process.env.EKART_API_USERNAME,

  password: process.env.EKART_API_PASSWORD,

  timeout: Number(process.env.EKART_TIMEOUT_MS || 30000),

  webhookSecret: process.env.EKART_WEBHOOK_SECRET || null,

  // Fixed Speed Express warehouse pickup details
  pickup: {
    name: process.env.EKART_PICKUP_NAME || "Speed Express",
    address: process.env.EKART_PICKUP_ADDRESS || "",
    city: process.env.EKART_PICKUP_CITY || "",
    state: process.env.EKART_PICKUP_STATE || "",
    pin: process.env.EKART_PICKUP_PIN || "",
    phone: process.env.EKART_PICKUP_PHONE || "",
    country: process.env.EKART_PICKUP_COUNTRY || "India",
    sellerGstin: process.env.EKART_SELLER_GSTIN || "",
  },
};

function validateEkartConfig() {
  if (!ekartConfig.enabled) {
    throw new Error("Ekart integration is disabled.");
  }

  const missing = requiredConfig.filter((key) => {
    return !process.env[key] || !process.env[key].trim();
  });

  if (missing.length > 0) {
    throw new Error(
      `Missing Ekart configuration: ${missing.join(", ")}`
    );
  }

  if (!Number.isFinite(ekartConfig.timeout) || ekartConfig.timeout <= 0) {
    throw new Error("Invalid EKART_TIMEOUT_MS configuration.");
  }

  try {
    const parsedUrl = new URL(ekartConfig.baseUrl);

    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
      throw new Error("Invalid protocol.");
    }
  } catch {
    throw new Error("Invalid EKART_BASE_URL configuration.");
  }
}

module.exports = {
  ekartConfig,
  validateEkartConfig,
};
