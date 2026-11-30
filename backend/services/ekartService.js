
const axios = require("axios");

const {
  ekartConfig,
  validateEkartConfig,
} = require("../config/ekart");

// --------------------------------------------------
// TOKEN CACHE
// --------------------------------------------------

let cachedToken = null;
let tokenExpiresAt = 0;
let authenticationPromise = null;

// --------------------------------------------------
// AXIOS CLIENT
// --------------------------------------------------

const client = axios.create({
  baseURL: ekartConfig.baseUrl,
  timeout: ekartConfig.timeout,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

// --------------------------------------------------
// GET EKART ACCESS TOKEN
// --------------------------------------------------

async function getAccessToken() {
  validateEkartConfig();

  if (cachedToken && Date.now() < tokenExpiresAt) {
    return cachedToken;
  }

  // Prevent multiple simultaneous authentication requests.
  if (authenticationPromise) {
    return authenticationPromise;
  }

  authenticationPromise = (async () => {
    try {
      const response = await client.post(
        `/integrations/v2/auth/token/${encodeURIComponent(
          ekartConfig.clientId
        )}`,
        {
          username: ekartConfig.username,
          password: ekartConfig.password,
        }
      );

      const token = response.data?.access_token;

      if (!token) {
        throw new Error("Ekart authentication failed: access token missing.");
      }

      cachedToken = token;

      const expiresIn = Number(
        response.data.expires_in || 86400
      );

      // Refresh the token five minutes before expiry.
      tokenExpiresAt =
        Date.now() + Math.max(expiresIn - 300, 60) * 1000;

      return cachedToken;
    } finally {
      authenticationPromise = null;
    }
  })();

  return authenticationPromise;
}

// --------------------------------------------------
// CLEAR CACHED TOKEN
// --------------------------------------------------

function clearAccessToken() {
  cachedToken = null;
  tokenExpiresAt = 0;
}

// --------------------------------------------------
// COMMON API REQUEST
// --------------------------------------------------

async function request(method, url, data, config = {}) {
  const token = await getAccessToken();

  try {
    const response = await client.request({
      ...config,
      method,
      url,
      data,
      headers: {
        ...config.headers,
        Authorization: `Bearer ${token}`,
      },
    });

    return response.data;
  } catch (error) {
    // Retry once if Ekart rejects the cached access token.
    if (error.response?.status === 401) {
      clearAccessToken();

      const newToken = await getAccessToken();

      const retryResponse = await client.request({
        ...config,
        method,
        url,
        data,
        headers: {
          ...config.headers,
          Authorization: `Bearer ${newToken}`,
        },
      });

      return retryResponse.data;
    }

    console.error(
      "Ekart API request failed:",
      {
        method,
        url,
        status: error.response?.status,
        response: error.response?.data,
        message: error.message,
      }
    );

    throw error;
  }
}

// --------------------------------------------------
// CREATE EKART SHIPMENT
// PUT /api/v1/package/create
// --------------------------------------------------

async function createShipment(shipmentData) {
  if (!shipmentData || typeof shipmentData !== "object") {
    throw new Error("Valid Ekart shipment data is required.");
  }

  return request(
    "PUT",
    "/api/v1/package/create",
    shipmentData
  );
}

// --------------------------------------------------
// TRACK EKART SHIPMENT
// GET /api/v1/track/:id
// --------------------------------------------------

async function trackShipment(trackingId) {
  if (!trackingId) {
    throw new Error("Ekart tracking ID is required.");
  }

  return request(
    "GET",
    `/api/v1/track/${encodeURIComponent(trackingId)}`
  );
}

// --------------------------------------------------
// CANCEL EKART SHIPMENT
// DELETE /api/v1/package/cancel
// --------------------------------------------------

async function cancelShipment(trackingId) {
  if (!trackingId) {
    throw new Error("Ekart tracking ID is required.");
  }

  return request(
    "DELETE",
    "/api/v1/package/cancel",
    undefined,
    {
      params: {
        tracking_id: trackingId,
      },
    }
  );
}

// --------------------------------------------------
// GET EKART SHIPPING LABEL
// POST /api/v1/package/label
// --------------------------------------------------

async function getShipmentLabel(waybills) {
  if (!Array.isArray(waybills) || waybills.length === 0) {
    throw new Error("At least one waybill is required.");
  }

  if (waybills.length > 100) {
    throw new Error("Maximum 100 waybills per label request.");
  }

  const validWaybills = waybills
    .filter((waybill) => typeof waybill === "string" || typeof waybill === "number")
    .map((waybill) => String(waybill).trim())
    .filter(Boolean);

  if (validWaybills.length !== waybills.length) {
    throw new Error("One or more waybills are invalid.");
  }

  return request(
    "POST",
    "/api/v1/package/label",
    {
      ids: validWaybills,
    }
  );
}

// --------------------------------------------------
// EXPORT FUNCTIONS
// --------------------------------------------------

module.exports = {
  getAccessToken,
  clearAccessToken,
  createShipment,
  trackShipment,
  cancelShipment,
  getShipmentLabel,
};
