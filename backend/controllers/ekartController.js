const mongoose = require("mongoose");

const Shipment = require("../models/Shipment");
const ekartService = require("../services/ekartService");
const { ekartConfig } = require("../config/ekart");

/* ============================================================
   1. HELPER FUNCTIONS
============================================================ */

const isValidObjectId = (id) =>
  typeof id === "string" &&
  mongoose.Types.ObjectId.isValid(id);

const findShipment = async (id) => {
  if (!isValidObjectId(id)) return null;
  return Shipment.findById(id);
};

const getEkartIdentifier = (shipment) =>
  shipment?.ekart?.trackingId ||
  shipment?.ekart?.waybill ||
  null;

const getEkartWaybill = (shipment) =>
  shipment?.ekart?.waybill || null;

const getErrorMessage = (error, fallback) =>
  error?.response?.data?.message ||
  error?.response?.data?.error ||
  error?.message ||
  fallback;

const getResponseStatus = (result) => {
  if (!result || typeof result !== "object") return "";

  return String(
    result.status ??
    result.data?.status ??
    result.data?.current_status ??
    ""
  )
    .trim()
    .toLowerCase();
};

const isEkartRejected = (result) => {
  if (
    !result ||
    typeof result !== "object" ||
    Array.isArray(result)
  ) {
    return true;
  }

  if (
    result.success === false ||
    result.status === false
  ) {
    return true;
  }

  return [
    "error",
    "failed",
    "failure",
    "rejected",
  ].includes(getResponseStatus(result));
};

const validateEkartResponse = (result) =>
  !isEkartRejected(result);

const isValidNumber = (value, minimum = 0) => {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    return false;
  }

  const number = Number(value);

  return Number.isFinite(number) && number >= minimum;
};

const isValidLocation = (location) => {
  if (
    !location ||
    typeof location !== "object" ||
    Array.isArray(location)
  ) {
    return false;
  }

  const requiredFields = [
    "address",
    "country",
    "name",
    "phone",
    "pin",
  ];

  return requiredFields.every((field) => {
    const value = location[field];

    return (
      value !== undefined &&
      value !== null &&
      String(value).trim() !== ""
    );
  });
};

/* ============================================================
   2. EKART PAYLOAD VALIDATION
============================================================ */

const buildEkartPickupLocation = () => {
  const pickup = ekartConfig.pickup || {};

  const addressParts = [
    pickup.address,
    pickup.city,
    pickup.state,
    pickup.pin,
  ].filter(
    (value) => String(value || "").trim() !== ""
  );

  return {
    address: addressParts.join(", "),
    country: pickup.country || "India",
    name: pickup.name || "Speed Express",
    phone: pickup.phone || "",
    pin: pickup.pin || "",
  };
};

const validateEkartPayload = (payload) => {
  if (
    !payload ||
    typeof payload !== "object" ||
    Array.isArray(payload)
  ) {
    return "A valid Ekart payload is required.";
  }

  const requiredFields = [
    "order_number",
    "invoice_number",
    "consignee_name",
    "payment_mode",
    "category_of_goods",
    "products_desc",
    "total_amount",
    "weight",
    "drop_location",
    "pickup_location",
    "service",
  ];

  const missingFields = requiredFields.filter(
    (field) => {
      const value = payload[field];

      return (
        value === undefined ||
        value === null ||
        (
          typeof value === "string" &&
          value.trim() === ""
        )
      );
    }
  );

  if (missingFields.length > 0) {
    return (
      "Missing required Ekart fields: " +
      missingFields.join(", ")
    );
  }

  const allowedPaymentModes = [
    "COD",
    "Prepaid",
    "Pickup",
  ];

  if (
    !allowedPaymentModes.includes(
      payload.payment_mode
    )
  ) {
    return (
      "Invalid payment_mode. Use COD, Prepaid or Pickup."
    );
  }

  const allowedServices = [
    "SURFACE",
    "EXPRESS",
  ];

  if (!allowedServices.includes(payload.service)) {
    return (
      "Invalid service. Use SURFACE or EXPRESS."
    );
  }

  if (!isValidNumber(payload.weight, 1)) {
    return "Shipment weight must be at least 1 gram.";
  }

  if (!isValidNumber(payload.total_amount, 1)) {
    return "Shipment total_amount must be at least 1.";
  }

  if (
    payload.tax_value !== undefined &&
    !isValidNumber(payload.tax_value, 0)
  ) {
    return "Invalid tax_value.";
  }

  if (
    payload.cod_amount !== undefined &&
    (
      !isValidNumber(payload.cod_amount, 0) ||
      Number(payload.cod_amount) > 49999
    )
  ) {
    return (
      "Invalid cod_amount. It must be between 0 and 49999."
    );
  }

  if (
    payload.quantity !== undefined &&
    !isValidNumber(payload.quantity, 1)
  ) {
    return "Shipment quantity must be at least 1.";
  }

  const dimensions = [
    "length",
    "width",
    "height",
  ];

  const hasAnyDimension = dimensions.some(
    (field) => payload[field] !== undefined
  );

  if (hasAnyDimension) {
    const missingDimensions = dimensions.filter(
      (field) => !isValidNumber(payload[field], 1)
    );

    if (missingDimensions.length > 0) {
      return (
        "Invalid or missing shipment dimensions: " +
        missingDimensions.join(", ")
      );
    }
  }

  if (!isValidLocation(payload.drop_location)) {
    return (
      "Valid drop_location is required. " +
      "Include address, country, name, phone and pin."
    );
  }

  if (!isValidLocation(payload.pickup_location)) {
    return (
      "Valid pickup_location is required. " +
      "Include address, country, name, phone and pin."
    );
  }

  if (
    payload.return_location !== undefined &&
    !isValidLocation(payload.return_location)
  ) {
    return (
      "Invalid return_location. " +
      "Include address, country, name, phone and pin."
    );
  }

  return null;
};

/* ============================================================
   3. EKART RESPONSE HELPERS
============================================================ */

const getEkartTrackingId = (result) =>
  result?.tracking_id ||
  result?.data?.tracking_id ||
  result?.data?.id ||
  null;

const getEkartWaybillFromResponse = (result) => {
  const barcodes =
    result?.barcodes ||
    result?.data?.barcodes ||
    [];

  if (!Array.isArray(barcodes)) return null;

  return barcodes[0]?.wbn
    ? String(barcodes[0].wbn)
    : null;
};

const isCancellationConfirmed = (result) => {
  const status = getResponseStatus(result);

  return [
    "cancelled",
    "canceled",
    "successfully cancelled",
    "successfully canceled",
  ].includes(status);
};

const saveShipment = async (shipment) => {
  await shipment.save();
  return shipment;
};

/* ============================================================
   4. EKART LABEL PDF EXTRACTION

   Supported response types:
   - PDF Buffer
   - PDF binary string
   - Base64 PDF string
   - Data URI containing Base64 PDF
   - Common nested JSON Base64 properties

   Does not treat ordinary JSON as a PDF.
============================================================ */

const isPdfBuffer = (buffer) => {
  return (
    Buffer.isBuffer(buffer) &&
    buffer.length >= 5 &&
    buffer.subarray(0, 5).toString("ascii") === "%PDF-"
  );
};

const decodeBase64Pdf = (value) => {
  if (typeof value !== "string") return null;

  let base64 = value.trim();

  if (!base64) return null;

  if (base64.startsWith("data:")) {
    const commaIndex = base64.indexOf(",");

    if (commaIndex === -1) return null;

    const header = base64.substring(0, commaIndex);

    if (!/application\/pdf/i.test(header)) {
      return null;
    }

    base64 = base64.substring(commaIndex + 1);
  }

  // Remove whitespace sometimes included in Base64 responses.
  base64 = base64.replace(/\s/g, "");

  // Reject strings that are not valid Base64.
  if (
    !/^[A-Za-z0-9+/]+={0,2}$/.test(base64) ||
    base64.length < 8
  ) {
    return null;
  }

  try {
    const buffer = Buffer.from(base64, "base64");

    return isPdfBuffer(buffer) ? buffer : null;
  } catch {
    return null;
  }
};

const extractPdfFromValue = (value, depth = 0) => {
  if (depth > 6 || value === null || value === undefined) {
    return null;
  }

  // Raw Buffer response.
  if (Buffer.isBuffer(value)) {
    return isPdfBuffer(value) ? value : null;
  }

  // ArrayBuffer response.
  if (value instanceof ArrayBuffer) {
    const buffer = Buffer.from(value);
    return isPdfBuffer(buffer) ? buffer : null;
  }

  // PDF binary string or Base64 string.
  if (typeof value === "string") {
    const trimmed = value.trim();

    if (trimmed.startsWith("%PDF-")) {
      const buffer = Buffer.from(value, "binary");
      return isPdfBuffer(buffer) ? buffer : null;
    }

    return decodeBase64Pdf(trimmed);
  }

  if (typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  // Common Ekart response property names.
  const possibleKeys = [
    "pdf",
    "label",
    "label_pdf",
    "pdf_file",
    "pdf_data",
    "pdf_base64",
    "label_base64",
    "base64",
    "content",
    "file",
    "document",
    "data",
  ];

  for (const key of possibleKeys) {
    if (value[key] !== undefined) {
      const found = extractPdfFromValue(
        value[key],
        depth + 1
      );

      if (found) return found;
    }
  }

  return null;
};

/* ============================================================
   5. CREATE EKART SHIPMENT

   POST /api/ekart/create

   Body:
   {
     "shipmentId": "MONGODB_SHIPMENT_ID",
     "ekartPayload": {}
   }
============================================================ */

exports.createEkartShipment = async (req, res) => {
  try {
    const {
      shipmentId,
      ekartPayload,
    } = req.body || {};

    if (!shipmentId || !ekartPayload) {
      return res.status(400).json({
        success: false,
        message:
          "Shipment ID and Ekart payload are required.",
      });
    }

    if (!isValidObjectId(shipmentId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid shipment ID.",
      });
    }

    const shipment = await findShipment(shipmentId);

    if (!shipment) {
      return res.status(404).json({
        success: false,
        message: "Speed Express shipment not found.",
      });
    }

    if (shipment.shippingProvider === "Ekart") {
      return res.status(409).json({
        success: false,
        message:
          "This shipment is already assigned to Ekart.",
        ekart: shipment.ekart,
      });
    }

    if (
      shipment.currentStatus === "Shipment Cancelled"
    ) {
      return res.status(400).json({
        success: false,
        message:
          "A cancelled shipment cannot be assigned to Ekart.",
      });
    }

    // Always use the configured Speed Express pickup address.
    const finalEkartPayload = {
      ...ekartPayload,
      pickup_location: buildEkartPickupLocation(),
    };

    const payloadError =
      validateEkartPayload(finalEkartPayload);

    if (payloadError) {
      return res.status(400).json({
        success: false,
        message: payloadError,
      });
    }

    if (
      shipment.trackingNumber &&
      String(finalEkartPayload.order_number)
        .trim()
        .toUpperCase() !==
      String(shipment.trackingNumber)
        .trim()
        .toUpperCase()
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Ekart order_number must match the Speed Express tracking number.",
      });
    }

    const result =
      await ekartService.createShipment(
        finalEkartPayload
      );

    if (!validateEkartResponse(result)) {
      return res.status(502).json({
        success: false,
        message:
          "Ekart rejected the shipment creation request.",
        data: result,
      });
    }

    const trackingId = getEkartTrackingId(result);

    if (!trackingId) {
      return res.status(502).json({
        success: false,
        message:
          "Ekart did not return a tracking ID.",
        data: result,
      });
    }

    const waybill =
      getEkartWaybillFromResponse(result);

    const barcodes =
      result?.barcodes ||
      result?.data?.barcodes ||
      [];

    const barcode =
      Array.isArray(barcodes)
        ? barcodes[0]
        : null;

    shipment.shippingProvider = "Ekart";

    shipment.ekart = {
      ...(shipment.ekart?.toObject?.() ||
        shipment.ekart ||
        {}),

      trackingId: String(trackingId),
      waybill: waybill,

      vendor:
        result?.vendor ||
        result?.data?.vendor ||
        null,

      orderNumber:
        barcode?.order ||
        finalEkartPayload.order_number ||
        null,

      lastSyncedAt: new Date(),

      rawStatus:
        result?.status !== undefined &&
        result?.status !== null
          ? String(result.status)
          : null,
    };

    await saveShipment(shipment);

    return res.status(200).json({
      success: true,
      message: "Ekart shipment created successfully.",
      shipment,
      ekartResponse: result,
    });
  } catch (error) {
    console.error(
      "EKART CREATE SHIPMENT ERROR:",
      error.response?.data || error.message
    );

    return res.status(
      error.response?.status || 500
    ).json({
      success: false,
      message: getErrorMessage(
        error,
        "Unable to create Ekart shipment."
      ),
    });
  }
};

/* ============================================================
   6. TRACK EKART SHIPMENT

   GET /api/ekart/track/:id

   :id = MongoDB Speed Express shipment ID
============================================================ */

exports.trackEkartShipment = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid shipment ID.",
      });
    }

    const shipment = await findShipment(id);

    if (!shipment) {
      return res.status(404).json({
        success: false,
        message: "Speed Express shipment not found.",
      });
    }

    if (shipment.shippingProvider !== "Ekart") {
      return res.status(400).json({
        success: false,
        message: "This is not an Ekart shipment.",
      });
    }

    const identifier = getEkartIdentifier(shipment);

    if (!identifier) {
      return res.status(400).json({
        success: false,
        message:
          "Ekart tracking ID or waybill is not available.",
      });
    }

    const result =
      await ekartService.trackShipment(identifier);

    if (!validateEkartResponse(result)) {
      return res.status(502).json({
        success: false,
        message: "Ekart tracking request failed.",
        data: result,
      });
    }

    const rawStatus =
      result?.status ||
      result?.data?.status ||
      result?.data?.current_status ||
      null;

    if (!shipment.ekart) {
      shipment.ekart = {};
    }

    shipment.ekart.lastSyncedAt = new Date();

    if (rawStatus) {
      shipment.ekart.rawStatus = String(rawStatus);
    }

    // Do not automatically map Ekart status to Speed Express status.
    await saveShipment(shipment);

    return res.status(200).json({
      success: true,
      message:
        "Ekart tracking information retrieved successfully.",
      shipment,
      data: result,
    });
  } catch (error) {
    console.error(
      "EKART TRACKING ERROR:",
      error.response?.data || error.message
    );

    return res.status(
      error.response?.status || 500
    ).json({
      success: false,
      message: getErrorMessage(
        error,
        "Unable to track Ekart shipment."
      ),
    });
  }
};

/* ============================================================
   7. CANCEL EKART SHIPMENT

   DELETE /api/ekart/cancel/:id

   :id = MongoDB Speed Express shipment ID
============================================================ */

exports.cancelEkartShipment = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid shipment ID.",
      });
    }

    const shipment = await findShipment(id);

    if (!shipment) {
      return res.status(404).json({
        success: false,
        message: "Speed Express shipment not found.",
      });
    }

    if (shipment.shippingProvider !== "Ekart") {
      return res.status(400).json({
        success: false,
        message: "This is not an Ekart shipment.",
      });
    }

    if (
      shipment.currentStatus === "Shipment Cancelled"
    ) {
      return res.status(409).json({
        success: false,
        message: "This shipment is already cancelled.",
      });
    }

    const identifier = getEkartIdentifier(shipment);

    if (!identifier) {
      return res.status(400).json({
        success: false,
        message:
          "Ekart tracking ID or waybill is not available.",
      });
    }

    const result =
      await ekartService.cancelShipment(identifier);

    if (!validateEkartResponse(result)) {
      return res.status(502).json({
        success: false,
        message: "Ekart cancellation request failed.",
        data: result,
      });
    }

    const confirmed = isCancellationConfirmed(result);

    if (confirmed) {
      shipment.currentStatus = "Shipment Cancelled";
      shipment.status = "Shipment Cancelled";

      if (!shipment.ekart) {
        shipment.ekart = {};
      }

      shipment.ekart.lastSyncedAt = new Date();
      shipment.ekart.rawStatus =
        getResponseStatus(result) || "cancelled";

      // The Shipment model save hook handles status history.
      await saveShipment(shipment);
    }

    return res.status(200).json({
      success: true,
      message: confirmed
        ? "Ekart shipment cancelled successfully."
        : "Ekart cancellation request submitted. Final confirmation is pending.",
      cancellationConfirmed: confirmed,
      data: result,
      shipment,
    });
  } catch (error) {
    console.error(
      "EKART CANCELLATION ERROR:",
      error.response?.data || error.message
    );

    return res.status(
      error.response?.status || 500
    ).json({
      success: false,
      message: getErrorMessage(
        error,
        "Unable to cancel Ekart shipment."
      ),
    });
  }
};

/* ============================================================
   8. GET EKART SHIPPING LABEL

   GET /api/ekart/label/:id

   :id = MongoDB Speed Express shipment ID

   Returns application/pdf only when an actual PDF
   is present in the Ekart response.
============================================================ */

exports.getEkartLabel = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid shipment ID.",
      });
    }

    const shipment = await findShipment(id);

    if (!shipment) {
      return res.status(404).json({
        success: false,
        message: "Speed Express shipment not found.",
      });
    }

    if (shipment.shippingProvider !== "Ekart") {
      return res.status(400).json({
        success: false,
        message: "This is not an Ekart shipment.",
      });
    }

    const waybill = getEkartWaybill(shipment);

    if (!waybill) {
      return res.status(400).json({
        success: false,
        message: "Ekart waybill is not available.",
      });
    }

    const result =
      await ekartService.getShipmentLabel([waybill]);

    if (
      result === undefined ||
      result === null ||
      (
        typeof result === "object" &&
        !Buffer.isBuffer(result) &&
        !validateEkartResponse(result)
      )
    ) {
      return res.status(502).json({
        success: false,
        message: "Unable to retrieve the Ekart label.",
        data: result,
      });
    }

    const pdfBuffer = extractPdfFromValue(result);

    if (!pdfBuffer) {
      // Do not return JSON with an application/pdf header.
      // This lets the frontend display the real API response/error.
      return res.status(502).json({
        success: false,
        message:
          "Ekart responded, but the response did not contain a recognizable PDF file. Check the Ekart label response format.",
        waybill,
        data: result,
      });
    }

    const safeWaybill = String(waybill).replace(
      /[^a-zA-Z0-9_-]/g,
      "_"
    );

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="Ekart-Label-${safeWaybill}.pdf"`
    );
    res.setHeader("Content-Length", pdfBuffer.length);
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");

    return res.status(200).end(pdfBuffer);
  } catch (error) {
    console.error(
      "EKART LABEL ERROR:",
      error.response?.data || error.message
    );

    if (!res.headersSent) {
      return res.status(
        error.response?.status || 500
      ).json({
        success: false,
        message: getErrorMessage(
          error,
          "Unable to retrieve the Ekart label."
        ),
        data: error.response?.data || null,
      });
    }

    res.destroy(error);
  }
};