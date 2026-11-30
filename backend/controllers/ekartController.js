
/* ============================================================
   SPEED EXPRESS - EKART CONTROLLER
   File: backend/controllers/ekartController.js

   FEATURES:
   1. Create Ekart Shipment
   2. Track Ekart Shipment
   3. Cancel Ekart Shipment
   4. Get Ekart Shipping Label

   IMPORTANT:
   - Existing Speed Express shipment data is preserved.
   - Ekart tracking IDs are stored in MongoDB.
   - Public Speed Express tracking numbers are not used
     as fake Ekart tracking IDs.
   - Shipment history is handled by the Shipment model.
============================================================ */

const mongoose = require("mongoose");

const Shipment = require("../models/Shipment");

const ekartService = require("../services/ekartService");
const { ekartConfig } = require("../config/ekart");


/* ============================================================
   1. HELPER FUNCTIONS
============================================================ */


/* ------------------------------------------------------------
   Check MongoDB ObjectId
------------------------------------------------------------ */

const isValidObjectId = (id) => {
  return (
    typeof id === "string" &&
    mongoose.Types.ObjectId.isValid(id)
  );
};


/* ------------------------------------------------------------
   Find Shipment
------------------------------------------------------------ */

const findShipment = async (id) => {
  if (!isValidObjectId(id)) {
    return null;
  }

  return Shipment.findById(id);
};


/* ------------------------------------------------------------
   Get Ekart Tracking Identifier

   Priority:
   1. Ekart tracking ID
   2. Ekart waybill

   Never use Speed Express tracking number as an
   Ekart identifier unless Ekart actually returned it.
------------------------------------------------------------ */

const getEkartIdentifier = (shipment) => {
  return (
    shipment?.ekart?.trackingId ||
    shipment?.ekart?.waybill ||
    null
  );
};


/* ------------------------------------------------------------
   Get Ekart Waybill
------------------------------------------------------------ */

const getEkartWaybill = (shipment) => {
  return shipment?.ekart?.waybill || null;
};


/* ------------------------------------------------------------
   Get Error Message
------------------------------------------------------------ */

const getErrorMessage = (error, fallback) => {
  return (
    error?.response?.data?.message ||
    error?.response?.data?.error ||
    error?.message ||
    fallback
  );
};


/* ------------------------------------------------------------
   Extract Ekart Response Status
------------------------------------------------------------ */

const getResponseStatus = (result) => {
  if (!result || typeof result !== "object") {
    return "";
  }

  return String(
    result.status ??
    result.data?.status ??
    result.data?.current_status ??
    ""
  )
    .trim()
    .toLowerCase();
};


/* ------------------------------------------------------------
   Check Ekart API Rejection

   An HTTP 200 response does not always mean the
   shipment was successfully created.

   Check explicit rejection indicators.
------------------------------------------------------------ */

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

  const status = getResponseStatus(result);

  const rejectedStatuses = [
    "error",
    "failed",
    "failure",
    "rejected",
  ];

  return rejectedStatuses.includes(status);
};


/* ------------------------------------------------------------
   Validate Ekart Response
------------------------------------------------------------ */

const validateEkartResponse = (result) => {
  return !isEkartRejected(result);
};


/* ------------------------------------------------------------
   Validate Numeric Value
------------------------------------------------------------ */

const isValidNumber = (
  value,
  minimum = 0
) => {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    return false;
  }

  const number = Number(value);

  return (
    Number.isFinite(number) &&
    number >= minimum
  );
};


/* ------------------------------------------------------------
   Validate Ekart Location

   Required fields from the documented locationV1 format:
   address, country, name, phone, pin
------------------------------------------------------------ */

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


/* ------------------------------------------------------------
   Validate Ekart Shipment Payload

   These checks validate essential fields.
   Ekart may require additional fields depending on
   shipment type, account configuration and API schema.
------------------------------------------------------------ */

/* ------------------------------------------------------------
   Build Fixed Speed Express Warehouse Pickup Location
------------------------------------------------------------ */

const buildEkartPickupLocation = () => {
  const pickup = ekartConfig.pickup || {};

  const addressParts = [
    pickup.address,
    pickup.city,
    pickup.state,
    pickup.pin,
  ].filter((value) => String(value || "").trim() !== "");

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


  // Payment mode validation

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
      "Invalid payment_mode. " +
      "Use COD, Prepaid or Pickup."
    );
  }


  // Service validation

  const allowedServices = [
    "SURFACE",
    "EXPRESS",
  ];

  if (
    !allowedServices.includes(payload.service)
  ) {
    return (
      "Invalid service. " +
      "Use SURFACE or EXPRESS."
    );
  }


  // Weight validation: grams

  if (!isValidNumber(payload.weight, 1)) {
    return "Shipment weight must be at least 1 gram.";
  }


  // Total amount validation

  if (
    !isValidNumber(payload.total_amount, 1)
  ) {
    return "Shipment total_amount must be at least 1.";
  }


  // Tax amount validation

  if (
    payload.tax_value !== undefined &&
    !isValidNumber(payload.tax_value, 0)
  ) {
    return "Invalid tax_value.";
  }


  // COD amount validation

  if (
    payload.cod_amount !== undefined &&
    (
      !isValidNumber(payload.cod_amount, 0) ||
      Number(payload.cod_amount) > 49999
    )
  ) {
    return "Invalid cod_amount. It must be between 0 and 49999.";
  }


  // Quantity validation

  if (
    payload.quantity !== undefined &&
    !isValidNumber(payload.quantity, 1)
  ) {
    return "Shipment quantity must be at least 1.";
  }


  // Dimensions validation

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


  // Address validation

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


/* ------------------------------------------------------------
   Get Ekart Tracking ID from Create Response
------------------------------------------------------------ */

const getEkartTrackingId = (result) => {
  return (
    result?.tracking_id ||
    result?.data?.tracking_id ||
    result?.data?.id ||
    null
  );
};


/* ------------------------------------------------------------
   Get Ekart Waybill from Create Response
------------------------------------------------------------ */

const getEkartWaybillFromResponse = (result) => {
  const barcodes =
    result?.barcodes ||
    result?.data?.barcodes ||
    [];

  if (!Array.isArray(barcodes)) {
    return null;
  }

  return barcodes[0]?.wbn
    ? String(barcodes[0].wbn)
    : null;
};


/* ------------------------------------------------------------
   Check Explicit Cancellation Confirmation

   Do not treat generic "success" as proof of final
   cancellation unless Ekart's response explicitly
   confirms the cancellation.
------------------------------------------------------------ */

const isCancellationConfirmed = (result) => {
  const status = getResponseStatus(result);

  const confirmedStatuses = [
    "cancelled",
    "canceled",
    "successfully cancelled",
    "successfully canceled",
  ];

  return confirmedStatuses.includes(status);
};


/* ------------------------------------------------------------
   Safely Save Shipment

   Uses the existing Shipment model save hooks.
------------------------------------------------------------ */

const saveShipment = async (shipment) => {
  await shipment.save();

  return shipment;
};


/* ============================================================
   2. CREATE EKART SHIPMENT

   METHOD:
   POST /api/ekart/create

   REQUEST BODY:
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


    /* --------------------------------------------------------
       Validate Request
    -------------------------------------------------------- */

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
/* --------------------------------------------------------
       Find Existing Speed Express Shipment
    -------------------------------------------------------- */

    const shipment =
      await findShipment(shipmentId);

    if (!shipment) {
      return res.status(404).json({
        success: false,
        message:
          "Speed Express shipment not found.",
      });
    }


    /* --------------------------------------------------------
       Prevent Duplicate Ekart Booking
    -------------------------------------------------------- */

    if (shipment.shippingProvider === "Ekart") {
      return res.status(409).json({
        success: false,
        message:
          "This shipment is already assigned to Ekart.",
        ekart: shipment.ekart,
      });
    }


    /* --------------------------------------------------------
       Prevent Cancelled Shipment Booking
    -------------------------------------------------------- */

    if (
      shipment.currentStatus ===
      "Shipment Cancelled"
    ) {
      return res.status(400).json({
        success: false,
        message:
          "A cancelled shipment cannot be assigned to Ekart.",
      });
    }


    /* --------------------------------------------------------
       Build Trusted Ekart Payload

       Always use the fixed Speed Express warehouse pickup.
    -------------------------------------------------------- */

    const finalEkartPayload = {
      ...ekartPayload,
      pickup_location: buildEkartPickupLocation(),
    };


    /* --------------------------------------------------------
       Validate Final Ekart Payload
    -------------------------------------------------------- */

    const payloadError =
      validateEkartPayload(finalEkartPayload);

    if (payloadError) {
      return res.status(400).json({
        success: false,
        message: payloadError,
      });
    }

    /* --------------------------------------------------------
       Match Speed Express Tracking Number
       with Ekart Order Number
    -------------------------------------------------------- */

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


    /* --------------------------------------------------------
       Create Shipment with Ekart
    -------------------------------------------------------- */

    const result =
      await ekartService.createShipment(finalEkartPayload);


    /* --------------------------------------------------------
       Validate Ekart Response
    -------------------------------------------------------- */

    if (!validateEkartResponse(result)) {
      return res.status(502).json({
        success: false,
        message:
          "Ekart rejected the shipment creation request.",
        data: result,
      });
    }


    /* --------------------------------------------------------
       Extract Ekart Tracking ID
    -------------------------------------------------------- */

    const trackingId =
      getEkartTrackingId(result);

    if (!trackingId) {
      return res.status(502).json({
        success: false,
        message:
          "Ekart did not return a tracking ID.",
        data: result,
      });
    }


    /* --------------------------------------------------------
       Extract Ekart Waybill
    -------------------------------------------------------- */

    const waybill =
      getEkartWaybillFromResponse(result);

    const barcode =
      Array.isArray(
        result?.barcodes ||
        result?.data?.barcodes
      )
        ? (
            result.barcodes ||
            result.data.barcodes
          )[0]
        : null;


    /* --------------------------------------------------------
       Save Ekart Information in MongoDB
    -------------------------------------------------------- */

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


    /* --------------------------------------------------------
       Success Response
    -------------------------------------------------------- */

    return res.status(200).json({
      success: true,
      message:
        "Ekart shipment created successfully.",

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
   3. TRACK EKART SHIPMENT

   METHOD:
   GET /api/ekart/track/:id

   PARAMETER:
   MongoDB Speed Express shipment ID
============================================================ */

exports.trackEkartShipment = async (req, res) => {
  try {
    const { id } = req.params;


    /* --------------------------------------------------------
       Validate Shipment ID
    -------------------------------------------------------- */

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid shipment ID.",
      });
    }


    /* --------------------------------------------------------
       Find Shipment
    -------------------------------------------------------- */

    const shipment =
      await findShipment(id);

    if (!shipment) {
      return res.status(404).json({
        success: false,
        message:
          "Speed Express shipment not found.",
      });
    }


    /* --------------------------------------------------------
       Verify Shipping Provider
    -------------------------------------------------------- */

    if (shipment.shippingProvider !== "Ekart") {
      return res.status(400).json({
        success: false,
        message:
          "This is not an Ekart shipment.",
      });
    }


    /* --------------------------------------------------------
       Get Ekart Identifier
    -------------------------------------------------------- */

    const identifier =
      getEkartIdentifier(shipment);

    if (!identifier) {
      return res.status(400).json({
        success: false,
        message:
          "Ekart tracking ID or waybill is not available.",
      });
    }


    /* --------------------------------------------------------
       Request Tracking Information
    -------------------------------------------------------- */

    const result =
      await ekartService.trackShipment(
        identifier
      );


    /* --------------------------------------------------------
       Validate Response
    -------------------------------------------------------- */

    if (!validateEkartResponse(result)) {
      return res.status(502).json({
        success: false,
        message:
          "Ekart tracking request failed.",
        data: result,
      });
    }


    /* --------------------------------------------------------
       Extract Raw Ekart Status
    -------------------------------------------------------- */

    const rawStatus =
      result?.status ||
      result?.data?.status ||
      result?.data?.current_status ||
      null;


    /* --------------------------------------------------------
       Update Ekart Synchronization Information
    -------------------------------------------------------- */

    if (!shipment.ekart) {
      shipment.ekart = {};
    }

    shipment.ekart.lastSyncedAt =
      new Date();

    if (rawStatus) {
      shipment.ekart.rawStatus =
        String(rawStatus);
    }


    /* --------------------------------------------------------
       Save Shipment

       Do not automatically change Speed Express
       status until Ekart status mapping is confirmed.
    -------------------------------------------------------- */

    await saveShipment(shipment);


    /* --------------------------------------------------------
       Return Tracking Information
    -------------------------------------------------------- */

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
   4. CANCEL EKART SHIPMENT

   METHOD:
   DELETE /api/ekart/cancel/:id

   PARAMETER:
   MongoDB Speed Express shipment ID
============================================================ */

exports.cancelEkartShipment = async (req, res) => {
  try {
    const { id } = req.params;


    /* --------------------------------------------------------
       Validate Shipment ID
    -------------------------------------------------------- */

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid shipment ID.",
      });
    }


    /* --------------------------------------------------------
       Find Shipment
    -------------------------------------------------------- */

    const shipment =
      await findShipment(id);

    if (!shipment) {
      return res.status(404).json({
        success: false,
        message:
          "Speed Express shipment not found.",
      });
    }


    /* --------------------------------------------------------
       Verify Shipping Provider
    -------------------------------------------------------- */

    if (shipment.shippingProvider !== "Ekart") {
      return res.status(400).json({
        success: false,
        message:
          "This is not an Ekart shipment.",
      });
    }


    /* --------------------------------------------------------
       Prevent Duplicate Cancellation
    -------------------------------------------------------- */

    if (
      shipment.currentStatus ===
      "Shipment Cancelled"
    ) {
      return res.status(409).json({
        success: false,
        message:
          "This shipment is already cancelled.",
      });
    }


    /* --------------------------------------------------------
       Get Ekart Identifier
    -------------------------------------------------------- */

    const identifier =
      getEkartIdentifier(shipment);

    if (!identifier) {
      return res.status(400).json({
        success: false,
        message:
          "Ekart tracking ID or waybill is not available.",
      });
    }


    /* --------------------------------------------------------
       Send Cancellation Request to Ekart
    -------------------------------------------------------- */

    const result =
      await ekartService.cancelShipment(
        identifier
      );


    /* --------------------------------------------------------
       Validate Response
    -------------------------------------------------------- */

    if (!validateEkartResponse(result)) {
      return res.status(502).json({
        success: false,
        message:
          "Ekart cancellation request failed.",
        data: result,
      });
    }


    /* --------------------------------------------------------
       Check Cancellation Confirmation
    -------------------------------------------------------- */

    const confirmed =
      isCancellationConfirmed(result);


    /* --------------------------------------------------------
       Update Local Shipment Only When Confirmed
    -------------------------------------------------------- */

    if (confirmed) {
      shipment.currentStatus =
        "Shipment Cancelled";

      if (!shipment.ekart) {
        shipment.ekart = {};
      }

      shipment.ekart.lastSyncedAt =
        new Date();

      shipment.ekart.rawStatus =
        getResponseStatus(result) ||
        "cancelled";


      // IMPORTANT:
      // Do not manually push to shipment.history.
      // Your Shipment model's pre-save hook should
      // create the status history entry.

      await saveShipment(shipment);
    }


    /* --------------------------------------------------------
       Cancellation Response
    -------------------------------------------------------- */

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
   5. GET EKART SHIPPING LABEL

   METHOD:
   GET /api/ekart/label/:id

   PARAMETER:
   MongoDB Speed Express shipment ID

   CURRENT RESPONSE:
   JSON

   The actual label response depends on Ekart API.
============================================================ */

exports.getEkartLabel = async (req, res) => {
  try {
    const { id } = req.params;


    /* --------------------------------------------------------
       Validate Shipment ID
    -------------------------------------------------------- */

    if (!isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid shipment ID.",
      });
    }


    /* --------------------------------------------------------
       Find Shipment
    -------------------------------------------------------- */

    const shipment =
      await findShipment(id);

    if (!shipment) {
      return res.status(404).json({
        success: false,
        message:
          "Speed Express shipment not found.",
      });
    }


    /* --------------------------------------------------------
       Verify Shipping Provider
    -------------------------------------------------------- */

    if (shipment.shippingProvider !== "Ekart") {
      return res.status(400).json({
        success: false,
        message:
          "This is not an Ekart shipment.",
      });
    }


    /* --------------------------------------------------------
       Get Ekart Waybill
    -------------------------------------------------------- */

    const waybill =
      getEkartWaybill(shipment);

    if (!waybill) {
      return res.status(400).json({
        success: false,
        message:
          "Ekart waybill is not available.",
      });
    }


    /* --------------------------------------------------------
       Request Ekart Label

       Ekart documentation supports up to 100 IDs.
       We request one shipment label here.
    -------------------------------------------------------- */

    const result =
      await ekartService.getShipmentLabel([
        waybill,
      ]);


    /* --------------------------------------------------------
       Validate Response
    -------------------------------------------------------- */

    if (
      result === undefined ||
      result === null ||
      (
        typeof result === "object" &&
        !validateEkartResponse(result)
      )
    ) {
      return res.status(502).json({
        success: false,
        message:
          "Unable to retrieve the Ekart label.",
        data: result,
      });
    }


    /* --------------------------------------------------------
       Return Label Response

       This controller currently returns JSON.
       If Ekart returns a PDF buffer, update the
       service and controller to send application/pdf.
    -------------------------------------------------------- */

    return res.status(200).json({
      success: true,

      message:
        "Ekart label retrieved successfully.",

      waybill,

      data: result,
    });

  } catch (error) {
    console.error(
      "EKART LABEL ERROR:",
      error.response?.data || error.message
    );

    return res.status(
      error.response?.status || 500
    ).json({
      success: false,

      message: getErrorMessage(
        error,
        "Unable to retrieve Ekart label."
      ),
    });
  }
};



