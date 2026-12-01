
import React, { useState } from "react";
import {
  createShipment,
  createEkartShipment,
  downloadShipmentLabel,
} from "../services/api";

// ============================================================
// SPEED EXPRESS - CREATE BOOKING
// Supports Manual and Ekart shipments
// Automatically attempts label download after successful booking
// ============================================================

const STATUS_OPTIONS = [
  "Shipment Booked",
  "Material Received at Origin Office",
  "In Transit to Next Hub",
  "Vehicle Delayed",
  "Out For Delivery",
  "Delivered Successfully",
  "Shipment Cancelled",
  "Delivery Attempted - Customer Unavailable",
  "Vehicle Breakdown",
];

const initialDateTime = () => {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  const parts = formatter.formatToParts(new Date());
  const values = {};

  parts.forEach((part) => {
    if (part.type !== "literal") values[part.type] = part.value;
  });

  const timeParts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());

  const timeValues = {};
  timeParts.forEach((part) => {
    if (part.type !== "literal") timeValues[part.type] = part.value;
  });

  return {
    date: `${values.year}-${values.month}-${values.day}`,
    time: `${timeValues.hour}:${timeValues.minute}`,
  };
};

const getIndiaDateTime = () => initialDateTime();

const createInitialForm = () => {
  const now = getIndiaDateTime();

  return {
    // Booking information
    shippingProvider: "Manual",
    bookingType: "Offline",
    bookingDate: now.date,
    bookingTime: now.time,
    trackingNumber: "",
    awdNumber: "",

    // Sender
    senderName: "",
    senderPhone: "",
    senderAddress: "",

    // Receiver
    receiverName: "",
    receiverPhone: "",
    receiverAddress: "",

    // Package
    packageType: "Parcel",
    weight: "",
    productCount: "1",
    invoiceNumber: "",
    eWayBillNumber: "",

    // Status
    status: "Shipment Booked",
    currentLocation: "",
    remarks: "",

    // Ekart seller and invoice
    sellerName: "",
    sellerGstNumber: "",
    invoiceDate: now.date,
    consigneeAlternatePhone: "",
    consigneeGstAmount: "",

    // Ekart payment and product
    paymentMode: "Prepaid",
    codAmount: "",
    taxValue: "",
    taxableAmount: "",
    totalAmount: "",
    commodityValue: "",
    categoryOfGoods: "",
    productsDescription: "",
    quantity: "1",
    weightInGrams: "",
    length: "",
    breadth: "",
    height: "",
    service: "SURFACE",
    returnReason: "",

    // Ekart pickup location
    pickupCity: "",
    pickupState: "",
    pickupPincode: "",
    pickupCountry: "India",

    // Ekart delivery location
    dropCity: "",
    dropState: "",
    dropPincode: "",
    dropCountry: "India",
  };
};

// ============================================================
// STYLES
// ============================================================

const styles = {
  page: {
    width: "100%",
    padding: "24px",
    boxSizing: "border-box",
    color: "#172033",
  },
  header: {
    background: "linear-gradient(120deg, #0b3d91, #1769aa, #00a7df)",
    color: "#ffffff",
    padding: "24px",
    borderRadius: "14px",
    marginBottom: "24px",
    boxShadow: "0 5px 18px rgba(11, 61, 145, 0.16)",
  },
  headerTitle: {
    margin: 0,
    fontSize: "25px",
    fontWeight: 750,
  },
  headerText: {
    margin: "8px 0 0",
    fontSize: "14px",
    opacity: 0.92,
  },
  section: {
    background: "#ffffff",
    border: "1px solid #e3eaf2",
    borderRadius: "12px",
    padding: "22px",
    marginBottom: "20px",
    boxShadow: "0 2px 8px rgba(15, 40, 75, 0.04)",
  },
  sectionTitle: {
    color: "#0b3d91",
    fontSize: "17px",
    fontWeight: 750,
    margin: "0 0 18px",
    paddingBottom: "12px",
    borderBottom: "1px solid #e8eef5",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: "16px",
  },
  field: {
    display: "flex",
    flexDirection: "column",
    gap: "7px",
    minWidth: 0,
  },
  label: {
    fontSize: "13px",
    fontWeight: 650,
    color: "#334155",
  },
  input: {
    width: "100%",
    minHeight: "43px",
    padding: "10px 12px",
    border: "1px solid #cbd5e1",
    borderRadius: "8px",
    outline: "none",
    fontSize: "14px",
    color: "#172033",
    background: "#ffffff",
    boxSizing: "border-box",
  },
  textarea: {
    width: "100%",
    minHeight: "90px",
    padding: "11px 12px",
    border: "1px solid #cbd5e1",
    borderRadius: "8px",
    outline: "none",
    fontSize: "14px",
    color: "#172033",
    background: "#ffffff",
    resize: "vertical",
    boxSizing: "border-box",
    fontFamily: "inherit",
  },
  fullWidth: {
    gridColumn: "1 / -1",
  },
  buttonRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: "12px",
    justifyContent: "flex-end",
    marginTop: "22px",
  },
  primaryButton: {
    border: "none",
    borderRadius: "8px",
    padding: "12px 22px",
    color: "#ffffff",
    background: "linear-gradient(120deg, #0b3d91, #1769aa)",
    fontSize: "14px",
    fontWeight: 700,
    cursor: "pointer",
  },
  secondaryButton: {
    border: "1px solid #cbd5e1",
    borderRadius: "8px",
    padding: "12px 22px",
    color: "#334155",
    background: "#ffffff",
    fontSize: "14px",
    fontWeight: 650,
    cursor: "pointer",
  },
  notice: {
    padding: "13px 15px",
    borderRadius: "9px",
    marginBottom: "16px",
    fontSize: "14px",
    lineHeight: 1.5,
  },
  success: {
    background: "#ecfdf5",
    border: "1px solid #a7f3d0",
    color: "#065f46",
  },
  error: {
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#991b1b",
  },
  warning: {
    background: "#fffbeb",
    border: "1px solid #fde68a",
    color: "#92400e",
  },
  info: {
    background: "#eff6ff",
    border: "1px solid #bfdbfe",
    color: "#1e40af",
  },
  helper: {
    fontSize: "12px",
    color: "#64748b",
    marginTop: "3px",
  },
};

// ============================================================
// REUSABLE FORM COMPONENTS
// ============================================================

const Field = ({
  label,
  name,
  value,
  onChange,
  type = "text",
  placeholder = "",
  required = false,
  disabled = false,
  min,
  max,
  step,
  helper,
}) => (
  <div style={styles.field}>
    <label style={styles.label} htmlFor={name}>
      {label}
      {required ? " *" : ""}
    </label>

    <input
      id={name}
      name={name}
      type={type}
      value={value ?? ""}
      onChange={onChange}
      placeholder={placeholder}
      required={required}
      disabled={disabled}
      min={min}
      max={max}
      step={step}
      style={{
        ...styles.input,
        background: disabled ? "#f1f5f9" : "#ffffff",
        cursor: disabled ? "not-allowed" : "text",
      }}
    />

    {helper && <small style={styles.helper}>{helper}</small>}
  </div>
);

const SelectField = ({
  label,
  name,
  value,
  onChange,
  options,
  required = false,
  disabled = false,
}) => (
  <div style={styles.field}>
    <label style={styles.label} htmlFor={name}>
      {label}
      {required ? " *" : ""}
    </label>

    <select
      id={name}
      name={name}
      value={value ?? ""}
      onChange={onChange}
      required={required}
      disabled={disabled}
      style={{
        ...styles.input,
        background: disabled ? "#f1f5f9" : "#ffffff",
      }}
    >
      {options.map((option) => {
        const item =
          typeof option === "string"
            ? { value: option, label: option }
            : option;

        return (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        );
      })}
    </select>
  </div>
);

const TextAreaField = ({
  label,
  name,
  value,
  onChange,
  placeholder = "",
  required = false,
}) => (
  <div style={{ ...styles.field, ...styles.fullWidth }}>
    <label style={styles.label} htmlFor={name}>
      {label}
      {required ? " *" : ""}
    </label>

    <textarea
      id={name}
      name={name}
      value={value ?? ""}
      onChange={onChange}
      placeholder={placeholder}
      required={required}
      style={styles.textarea}
    />
  </div>
);

const Section = ({ title, children }) => (
  <section style={styles.section}>
    <h2 style={styles.sectionTitle}>{title}</h2>
    {children}
  </section>
);

const Notice = ({ type = "info", children }) => (
  <div
    role={type === "error" ? "alert" : "status"}
    style={{
      ...styles.notice,
      ...(type === "success"
        ? styles.success
        : type === "error"
          ? styles.error
          : type === "warning"
            ? styles.warning
            : styles.info),
    }}
  >
    {children}
  </div>
);

// ============================================================
// RESPONSE HELPERS
// ============================================================

const getSavedShipment = (response) => {
  if (!response) return null;

  return (
    response.shipment ||
    response.data?.shipment ||
    response.data?.data?.shipment ||
    response.data ||
    response
  );
};

const getShipmentId = (response) => {
  const shipment = getSavedShipment(response);

  return (
    shipment?._id ||
    shipment?.id ||
    response?.shipmentId ||
    response?.data?.shipmentId ||
    null
  );
};

const getTrackingNumber = (response, fallback) => {
  const shipment = getSavedShipment(response);

  return (
    shipment?.trackingNumber ||
    response?.trackingNumber ||
    response?.data?.trackingNumber ||
    fallback
  );
};

const getAwdNumber = (response, fallback) => {
  const shipment = getSavedShipment(response);

  return (
    shipment?.awdNumber ||
    response?.awdNumber ||
    response?.data?.awdNumber ||
    fallback
  );
};

const getEkartResult = (response) => {
  return (
    response?.data?.data ||
    response?.data?.shipment ||
    response?.data ||
    response?.shipment ||
    response
  );
};

const isValidNumber = (value) => {
  return value !== "" && Number.isFinite(Number(value)) && Number(value) >= 0;
};

const generateTrackingNumber = () => {
  const number = Math.floor(100000 + Math.random() * 900000);
  return `SPEED${number}`;
};

// ============================================================
// MAIN COMPONENT
// ============================================================

const CreateBooking = () => {
  const [form, setForm] = useState(createInitialForm);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(null);
  const [labelMessage, setLabelMessage] = useState("");
  const [labelError, setLabelError] = useState("");

  // ----------------------------------------------------------
  // INPUT CHANGE
  // ----------------------------------------------------------

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError("");
    setSuccess(null);
    setLabelMessage("");
    setLabelError("");
  };

  // ----------------------------------------------------------
  // RESET FORM
  // ----------------------------------------------------------

  const handleReset = () => {
    if (loading) return;

    setForm(createInitialForm());
    setError("");
    setSuccess(null);
    setLabelMessage("");
    setLabelError("");
  };

  // ----------------------------------------------------------
  // PROVIDER CHANGE
  // ----------------------------------------------------------

  const handleProviderChange = (event) => {
    const provider = event.target.value;

    setForm((previous) => ({
      ...previous,
      shippingProvider: provider,
    }));

    setError("");
    setSuccess(null);
    setLabelMessage("");
    setLabelError("");
  };

  // ----------------------------------------------------------
  // BOOKING TYPE CHANGE
  // ----------------------------------------------------------

  const handleBookingTypeChange = (event) => {
    const bookingType = event.target.value;

    setForm((previous) => ({
      ...previous,
      bookingType,
      trackingNumber:
        bookingType === "Online"
          ? generateTrackingNumber()
          : "",
    }));

    setError("");
    setSuccess(null);
  };

  // ----------------------------------------------------------
  // GENERATE TRACKING NUMBER
  // ----------------------------------------------------------

  const handleGenerateTrackingNumber = () => {
    setForm((previous) => ({
      ...previous,
      trackingNumber: generateTrackingNumber(),
    }));
  };

  // ----------------------------------------------------------
  // COMMON FORM VALIDATION
  // ----------------------------------------------------------

  const validateCommonForm = () => {
    if (!form.bookingDate) {
      return "Please select booking date.";
    }

    if (!form.bookingTime) {
      return "Please select booking time.";
    }

    if (
      form.bookingType === "Offline" &&
      !form.trackingNumber.trim()
    ) {
      return "Please enter the offline tracking number.";
    }

    if (!form.senderName.trim()) {
      return "Please enter sender name.";
    }

    if (!form.senderPhone.trim()) {
      return "Please enter sender phone number.";
    }

    if (!form.senderAddress.trim()) {
      return "Please enter sender address.";
    }

    if (!form.receiverName.trim()) {
      return "Please enter receiver name.";
    }

    if (!form.receiverPhone.trim()) {
      return "Please enter receiver phone number.";
    }

    if (!form.receiverAddress.trim()) {
      return "Please enter receiver address.";
    }

    if (!isValidNumber(form.weight) || Number(form.weight) <= 0) {
      return "Please enter a valid package weight greater than zero.";
    }

    if (
      !isValidNumber(form.productCount) ||
      Number(form.productCount) < 1
    ) {
      return "Product count must be at least 1.";
    }

    return "";
  };

  // ----------------------------------------------------------
  // EKART FORM VALIDATION
  // ----------------------------------------------------------

  const validateEkartForm = () => {
    if (!form.sellerName.trim()) {
      return "Please enter Ekart seller name.";
    }

    if (!form.productsDescription.trim()) {
      return "Please enter product description.";
    }

    if (!form.categoryOfGoods.trim()) {
      return "Please enter category of goods.";
    }

    if (!form.quantity || Number(form.quantity) < 1) {
      return "Please enter a valid product quantity.";
    }

    if (!form.weightInGrams || Number(form.weightInGrams) <= 0) {
      return "Please enter package weight in grams.";
    }

    if (!form.length || Number(form.length) <= 0) {
      return "Please enter package length.";
    }

    if (!form.breadth || Number(form.breadth) <= 0) {
      return "Please enter package breadth.";
    }

    if (!form.height || Number(form.height) <= 0) {
      return "Please enter package height.";
    }

    if (!form.pickupCity.trim()) {
      return "Please enter Ekart pickup city.";
    }

    if (!form.pickupState.trim()) {
      return "Please enter Ekart pickup state.";
    }

    if (!form.pickupPincode.trim()) {
      return "Please enter Ekart pickup PIN code.";
    }

    if (!form.dropCity.trim()) {
      return "Please enter Ekart delivery city.";
    }

    if (!form.dropState.trim()) {
      return "Please enter Ekart delivery state.";
    }

    if (!form.dropPincode.trim()) {
      return "Please enter Ekart delivery PIN code.";
    }

    if (
      form.paymentMode === "COD" &&
      (!isValidNumber(form.codAmount) || Number(form.codAmount) <= 0)
    ) {
      return "Please enter a valid COD amount.";
    }

    return "";
  };

  // ----------------------------------------------------------
  // BUILD SPEED EXPRESS SHIPMENT PAYLOAD
  // IMPORTANT:
  // Do not send shippingProvider: "Ekart" here.
  // The backend must first create the Speed Express shipment.
  // The Ekart endpoint then attaches Ekart to that shipment.
  // ----------------------------------------------------------

  const buildShipmentPayload = (trackingNumber) => {
    return {
      bookingType: form.bookingType,
      trackingNumber,

      bookingDate: form.bookingDate || null,
      bookingTime: form.bookingTime || null,

      senderName: form.senderName.trim(),
      senderPhone: form.senderPhone.trim(),
      senderAddress: form.senderAddress.trim(),

      receiverName: form.receiverName.trim(),
      receiverPhone: form.receiverPhone.trim(),
      receiverAddress: form.receiverAddress.trim(),

      packageType: form.packageType,
      weight: Number(form.weight),
      productCount: Number(form.productCount),

      invoiceNumber: form.invoiceNumber.trim(),
      eWayBillNumber: form.eWayBillNumber.trim(),

      status: form.status,
      currentLocation: form.currentLocation.trim(),
      remarks: form.remarks.trim(),
    };
  };

  // ----------------------------------------------------------
  // BUILD EKART PAYLOAD
  // ----------------------------------------------------------

  const buildEkartPayload = (trackingNumber) => {
    const isCod = form.paymentMode === "COD";

    return {
      order_number: trackingNumber,

      seller_name: form.sellerName.trim(),
      seller_gst_tin: form.sellerGstNumber.trim(),

      invoice_number: form.invoiceNumber.trim(),
      invoice_date: form.invoiceDate || form.bookingDate,

      consignee_name: form.receiverName.trim(),
      consignee_address: form.receiverAddress.trim(),
      consignee_phone: form.receiverPhone.trim(),
      consignee_alternate_phone: form.consigneeAlternatePhone.trim(),
      consignee_gst_amount: Number(form.consigneeGstAmount || 0),

      payment_mode: form.paymentMode,
      cod_amount: isCod ? Number(form.codAmount || 0) : 0,

      tax_value: Number(form.taxValue || 0),
      taxable_amount: Number(form.taxableAmount || 0),
      total_amount: Number(form.totalAmount || 0),
      commodity_value: Number(form.commodityValue || 0),

      category_of_goods: form.categoryOfGoods.trim(),
      products_desc: form.productsDescription.trim(),
      quantity: Number(form.quantity),

      weight: Number(form.weightInGrams),
      length: Number(form.length),
      breadth: Number(form.breadth),
      height: Number(form.height),

      service: form.service,
      return_reason: form.returnReason.trim(),

      pickup_location: {
        city: form.pickupCity.trim(),
        state: form.pickupState.trim(),
        pin: form.pickupPincode.trim(),
        country: form.pickupCountry,
      },

      drop_location: {
        city: form.dropCity.trim(),
        state: form.dropState.trim(),
        pin: form.dropPincode.trim(),
        country: form.dropCountry,
      },
    };
  };

  // ----------------------------------------------------------
  // DOWNLOAD LABEL
  // Manual label uses Speed Express tracking number.
  // Ekart label uses the saved MongoDB shipment ID.
  // ----------------------------------------------------------

  const downloadBookingLabel = async ({
    provider,
    trackingNumber,
    shipmentId,
  }) => {
    if (provider === "Ekart") {
      if (!shipmentId) {
        throw new Error(
          "Shipment ID is missing. Cannot request the Ekart label."
        );
      }

      return downloadShipmentLabel(shipmentId, "Ekart");
    }

    if (!trackingNumber) {
      throw new Error(
        "Tracking number is missing. Cannot request the shipping label."
      );
    }

    return downloadShipmentLabel(trackingNumber, "Manual");
  };

  // ----------------------------------------------------------
  // CREATE BOOKING
  // ----------------------------------------------------------

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (loading) return;

    setError("");
    setSuccess(null);
    setLabelMessage("");
    setLabelError("");

    const commonError = validateCommonForm();

    if (commonError) {
      setError(commonError);
      return;
    }

    if (form.shippingProvider === "Ekart") {
      const ekartError = validateEkartForm();

      if (ekartError) {
        setError(ekartError);
        return;
      }
    }

    setLoading(true);

    try {
      const trackingNumber =
        form.bookingType === "Online"
          ? form.trackingNumber.trim() || generateTrackingNumber()
          : form.trackingNumber.trim().toUpperCase();

      // STEP 1: Create Speed Express shipment first.
      const shipmentPayload = buildShipmentPayload(trackingNumber);

      const shipmentResponse = await createShipment(shipmentPayload);

      const savedShipment = getSavedShipment(shipmentResponse);
      const shipmentId = getShipmentId(shipmentResponse);

      const savedTrackingNumber = getTrackingNumber(
        shipmentResponse,
        trackingNumber
      );

      const savedAwdNumber = getAwdNumber(
        shipmentResponse,
        form.awdNumber
      );

      if (!savedShipment && !shipmentId) {
        throw new Error(
          "Shipment creation response did not contain a saved shipment."
        );
      }

      let ekartResponse = null;
      let ekartTrackingId = "";
      let ekartWaybill = "";

      // STEP 2: If Ekart is selected, create the Ekart shipment.
      if (form.shippingProvider === "Ekart") {
        if (!shipmentId) {
          throw new Error(
            "Speed Express shipment was created, but its database ID was not returned. Ekart shipment could not be created."
          );
        }

        const ekartPayload = buildEkartPayload(savedTrackingNumber);

        ekartResponse = await createEkartShipment(
          shipmentId,
          ekartPayload
        );

        const ekartResult = getEkartResult(ekartResponse);

        ekartTrackingId =
          ekartResult?.trackingId ||
          ekartResult?.tracking_id ||
          ekartResult?.id ||
          "";

        ekartWaybill =
          ekartResult?.waybill ||
          ekartResult?.wbn ||
          ekartResult?.awb ||
          "";

        if (
          ekartResponse?.success === false ||
          ekartResponse?.data?.success === false
        ) {
          throw new Error(
            ekartResponse?.message ||
              ekartResponse?.data?.message ||
              "Ekart shipment creation failed."
          );
        }
      }

      // STEP 3: Booking is successful.
      // Set success before label download so label failure does not
      // incorrectly report the booking itself as failed.
      setSuccess({
        provider: form.shippingProvider,
        trackingNumber: savedTrackingNumber,
        awdNumber: savedAwdNumber,
        shipmentId,
        ekartTrackingId,
        ekartWaybill,
        message:
          form.shippingProvider === "Ekart"
            ? "Speed Express and Ekart shipment created successfully."
            : "Speed Express shipment created successfully.",
      });

      // STEP 4: Automatically request label.
      try {
        await downloadBookingLabel({
          provider: form.shippingProvider,
          trackingNumber: savedTrackingNumber,
          shipmentId,
        });

        setLabelMessage(
          "Label download request completed. Check your browser downloads."
        );
      } catch (labelDownloadError) {
        console.error("Label download error:", labelDownloadError);

        setLabelError(
          labelDownloadError?.message ||
            "Shipment was created, but the label could not be downloaded."
        );
      }

      // STEP 5: Reset form after successful booking.
      setForm(createInitialForm());
    } catch (submitError) {
      console.error("Create booking error:", submitError);

      setError(
        submitError?.message ||
          "Unable to create shipment. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // ==========================================================
  // JSX
  // ==========================================================

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <h1 style={styles.headerTitle}>Create Shipment Booking</h1>
        <p style={styles.headerText}>
          Create a Manual or Ekart shipment using Speed Express.
        </p>
      </div>

      {error && <Notice type="error">{error}</Notice>}

      {success && (
        <Notice type="success">
          <strong>{success.message}</strong>
          <div style={{ marginTop: "8px" }}>
            Tracking Number: <strong>{success.trackingNumber}</strong>
          </div>

          {success.awdNumber && (
            <div>
              AWD Number: <strong>{success.awdNumber}</strong>
            </div>
          )}

          {success.shipmentId && (
            <div>
              Shipment ID: <strong>{success.shipmentId}</strong>
            </div>
          )}

          {success.provider === "Ekart" && (
            <>
              {success.ekartTrackingId && (
                <div>
                  Ekart Tracking ID:{" "}
                  <strong>{success.ekartTrackingId}</strong>
                </div>
              )}

              {success.ekartWaybill && (
                <div>
                  Ekart Waybill: <strong>{success.ekartWaybill}</strong>
                </div>
              )}
            </>
          )}
        </Notice>
      )}

      {labelMessage && (
        <Notice type="success">{labelMessage}</Notice>
      )}

      {labelError && (
        <Notice type="warning">
          <strong>Shipment created successfully, but label download failed.</strong>
          <div style={{ marginTop: "5px" }}>{labelError}</div>
        </Notice>
      )}

      <form onSubmit={handleSubmit}>
        {/* ================================================== */}
        {/* BOOKING INFORMATION */}
        {/* ================================================== */}

        <Section title="Booking Information">
          <div style={styles.grid}>
            <SelectField
              label="Shipping Provider"
              name="shippingProvider"
              value={form.shippingProvider}
              onChange={handleProviderChange}
              options={["Manual", "Ekart"]}
              required
            />

            <SelectField
              label="Booking Type"
              name="bookingType"
              value={form.bookingType}
              onChange={handleBookingTypeChange}
              options={["Online", "Offline"]}
              required
            />

            <Field
              label="Booking Date"
              name="bookingDate"
              type="date"
              value={form.bookingDate}
              onChange={handleChange}
              required
            />

            <Field
              label="Booking Time"
              name="bookingTime"
              type="time"
              value={form.bookingTime}
              onChange={handleChange}
              required
            />

            <div style={styles.field}>
              <label style={styles.label} htmlFor="trackingNumber">
                Tracking Number *
              </label>

              <div style={{ display: "flex", gap: "8px" }}>
                <input
                  id="trackingNumber"
                  name="trackingNumber"
                  type="text"
                  value={form.trackingNumber}
                  onChange={handleChange}
                  placeholder={
                    form.bookingType === "Online"
                      ? "Auto-generated SPEED number"
                      : "Enter offline tracking number"
                  }
                  readOnly={form.bookingType === "Online"}
                  required
                  style={{
                    ...styles.input,
                    minWidth: 0,
                    flex: 1,
                    background:
                      form.bookingType === "Online"
                        ? "#f1f5f9"
                        : "#ffffff",
                  }}
                />

                {form.bookingType === "Online" && (
                  <button
                    type="button"
                    onClick={handleGenerateTrackingNumber}
                    style={{
                      ...styles.secondaryButton,
                      padding: "9px 12px",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Generate
                  </button>
                )}
              </div>

              {form.bookingType === "Online" && (
                <small style={styles.helper}>
                  A SPEED followed by six digits is generated automatically.
                </small>
              )}
            </div>

            <Field
              label="AWD Number"
              name="awdNumber"
              value={form.awdNumber}
              onChange={handleChange}
              placeholder="Enter AWD number (optional)"
            />
          </div>
        </Section>

        {/* ================================================== */}
        {/* SENDER INFORMATION */}
        {/* ================================================== */}

        <Section title="Sender Information">
          <div style={styles.grid}>
            <Field
              label="Sender Name"
              name="senderName"
              value={form.senderName}
              onChange={handleChange}
              placeholder="Enter sender name"
              required
            />

            <Field
              label="Sender Phone"
              name="senderPhone"
              type="tel"
              value={form.senderPhone}
              onChange={handleChange}
              placeholder="Enter sender phone number"
              required
            />

            <TextAreaField
              label="Sender Address"
              name="senderAddress"
              value={form.senderAddress}
              onChange={handleChange}
              placeholder="Enter complete sender address"
              required
            />
          </div>
        </Section>

        {/* ================================================== */}
        {/* RECEIVER INFORMATION */}
        {/* ================================================== */}

        <Section title="Receiver Information">
          <div style={styles.grid}>
            <Field
              label="Receiver Name"
              name="receiverName"
              value={form.receiverName}
              onChange={handleChange}
              placeholder="Enter receiver name"
              required
            />

            <Field
              label="Receiver Phone"
              name="receiverPhone"
              type="tel"
              value={form.receiverPhone}
              onChange={handleChange}
              placeholder="Enter receiver phone number"
              required
            />

            <TextAreaField
              label="Receiver Address"
              name="receiverAddress"
              value={form.receiverAddress}
              onChange={handleChange}
              placeholder="Enter complete receiver address"
              required
            />
          </div>
        </Section>

        {/* ================================================== */}
        {/* PACKAGE INFORMATION */}
        {/* ================================================== */}

        <Section title="Package Information">
          <div style={styles.grid}>
            <SelectField
              label="Package Type"
              name="packageType"
              value={form.packageType}
              onChange={handleChange}
              options={[
                "Parcel",
                "Document",
                "Box",
                "Corporate Gift",
                "Other",
              ]}
              required
            />

            <Field
              label="Weight (KG)"
              name="weight"
              type="number"
              value={form.weight}
              onChange={handleChange}
              placeholder="Enter weight in KG"
              min="0.01"
              step="0.01"
              required
            />

            <Field
              label="Product Count"
              name="productCount"
              type="number"
              value={form.productCount}
              onChange={handleChange}
              min="1"
              step="1"
              required
            />

            <Field
              label="Invoice Number"
              name="invoiceNumber"
              value={form.invoiceNumber}
              onChange={handleChange}
              placeholder="Enter invoice number"
            />

            <Field
              label="E-Way Bill Number"
              name="eWayBillNumber"
              value={form.eWayBillNumber}
              onChange={handleChange}
              placeholder="Enter e-way bill number"
            />
          </div>
        </Section>

        {/* ================================================== */}
        {/* EKART SELLER AND INVOICE */}
        {/* ================================================== */}

        {form.shippingProvider === "Ekart" && (
          <>
            <Section title="Ekart Seller and Invoice Information">
              <div style={styles.grid}>
                <Field
                  label="Seller Name"
                  name="sellerName"
                  value={form.sellerName}
                  onChange={handleChange}
                  placeholder="Enter seller name"
                  required
                />

                <Field
                  label="Seller GST Number"
                  name="sellerGstNumber"
                  value={form.sellerGstNumber}
                  onChange={handleChange}
                  placeholder="Enter seller GST number"
                />

                <Field
                  label="Invoice Date"
                  name="invoiceDate"
                  type="date"
                  value={form.invoiceDate}
                  onChange={handleChange}
                />

                <Field
                  label="Consignee Alternate Phone"
                  name="consigneeAlternatePhone"
                  type="tel"
                  value={form.consigneeAlternatePhone}
                  onChange={handleChange}
                  placeholder="Enter alternate phone number"
                />

                <Field
                  label="Consignee GST Amount"
                  name="consigneeGstAmount"
                  type="number"
                  value={form.consigneeGstAmount}
                  onChange={handleChange}
                  min="0"
                  step="0.01"
                />
              </div>
            </Section>

            {/* ============================================== */}
            {/* EKART PRODUCT AND PAYMENT */}
            {/* ============================================== */}

            <Section title="Ekart Product and Payment Information">
              <div style={styles.grid}>
                <SelectField
                  label="Payment Mode"
                  name="paymentMode"
                  value={form.paymentMode}
                  onChange={handleChange}
                  options={["Prepaid", "COD", "Pickup"]}
                  required
                />

                {form.paymentMode === "COD" && (
                  <Field
                    label="COD Amount"
                    name="codAmount"
                    type="number"
                    value={form.codAmount}
                    onChange={handleChange}
                    placeholder="Enter COD amount"
                    min="0"
                    step="0.01"
                    required
                  />
                )}

                <Field
                  label="Tax Value"
                  name="taxValue"
                  type="number"
                  value={form.taxValue}
                  onChange={handleChange}
                  min="0"
                  step="0.01"
                />

                <Field
                  label="Taxable Amount"
                  name="taxableAmount"
                  type="number"
                  value={form.taxableAmount}
                  onChange={handleChange}
                  min="0"
                  step="0.01"
                />

                <Field
                  label="Total Amount"
                  name="totalAmount"
                  type="number"
                  value={form.totalAmount}
                  onChange={handleChange}
                  min="0"
                  step="0.01"
                />

                <Field
                  label="Commodity Value"
                  name="commodityValue"
                  type="number"
                  value={form.commodityValue}
                  onChange={handleChange}
                  min="0"
                  step="0.01"
                />

                <Field
                  label="Category of Goods"
                  name="categoryOfGoods"
                  value={form.categoryOfGoods}
                  onChange={handleChange}
                  placeholder="Enter category of goods"
                  required
                />

                <Field
                  label="Quantity"
                  name="quantity"
                  type="number"
                  value={form.quantity}
                  onChange={handleChange}
                  min="1"
                  step="1"
                  required
                />

                <TextAreaField
                  label="Products Description"
                  name="productsDescription"
                  value={form.productsDescription}
                  onChange={handleChange}
                  placeholder="Describe the products in the shipment"
                  required
                />
              </div>
            </Section>

            {/* ============================================== */}
            {/* EKART PACKAGE DIMENSIONS */}
            {/* ============================================== */}

            <Section title="Ekart Package Dimensions and Service">
              <div style={styles.grid}>
                <Field
                  label="Weight (Grams)"
                  name="weightInGrams"
                  type="number"
                  value={form.weightInGrams}
                  onChange={handleChange}
                  placeholder="Enter weight in grams"
                  min="1"
                  required
                />

                <Field
                  label="Length (CM)"
                  name="length"
                  type="number"
                  value={form.length}
                  onChange={handleChange}
                  min="0.1"
                  step="0.1"
                  required
                />

                <Field
                  label="Breadth (CM)"
                  name="breadth"
                  type="number"
                  value={form.breadth}
                  onChange={handleChange}
                  min="0.1"
                  step="0.1"
                  required
                />

                <Field
                  label="Height (CM)"
                  name="height"
                  type="number"
                  value={form.height}
                  onChange={handleChange}
                  min="0.1"
                  step="0.1"
                  required
                />

                <SelectField
                  label="Ekart Service"
                  name="service"
                  value={form.service}
                  onChange={handleChange}
                  options={[
                    { value: "SURFACE", label: "Surface" },
                    { value: "EXPRESS", label: "Express" },
                  ]}
                  required
                />

                <Field
                  label="Return Reason"
                  name="returnReason"
                  value={form.returnReason}
                  onChange={handleChange}
                  placeholder="Enter return reason if applicable"
                />
              </div>
            </Section>

            {/* ============================================== */}
            {/* EKART PICKUP LOCATION */}
            {/* ============================================== */}

            <Section title="Ekart Pickup Location">
              <div style={styles.grid}>
                <Field
                  label="Pickup City"
                  name="pickupCity"
                  value={form.pickupCity}
                  onChange={handleChange}
                  placeholder="Enter pickup city"
                  required
                />

                <Field
                  label="Pickup State"
                  name="pickupState"
                  value={form.pickupState}
                  onChange={handleChange}
                  placeholder="Enter pickup state"
                  required
                />

                <Field
                  label="Pickup PIN Code"
                  name="pickupPincode"
                  value={form.pickupPincode}
                  onChange={handleChange}
                  placeholder="Enter pickup PIN code"
                  required
                />

                <Field
                  label="Pickup Country"
                  name="pickupCountry"
                  value={form.pickupCountry}
                  onChange={handleChange}
                  required
                />
              </div>
            </Section>

            {/* ============================================== */}
            {/* EKART DELIVERY LOCATION */}
            {/* ============================================== */}

            <Section title="Ekart Delivery Location">
              <div style={styles.grid}>
                <Field
                  label="Delivery City"
                  name="dropCity"
                  value={form.dropCity}
                  onChange={handleChange}
                  placeholder="Enter delivery city"
                  required
                />

                <Field
                  label="Delivery State"
                  name="dropState"
                  value={form.dropState}
                  onChange={handleChange}
                  placeholder="Enter delivery state"
                  required
                />

                <Field
                  label="Delivery PIN Code"
                  name="dropPincode"
                  value={form.dropPincode}
                  onChange={handleChange}
                  placeholder="Enter delivery PIN code"
                  required
                />

                <Field
                  label="Delivery Country"
                  name="dropCountry"
                  value={form.dropCountry}
                  onChange={handleChange}
                  required
                />
              </div>
            </Section>
          </>
        )}

        {/* ================================================== */}
        {/* SHIPMENT STATUS */}
        {/* ================================================== */}

        <Section title="Shipment Status">
          <div style={styles.grid}>
            <SelectField
              label="Shipment Status"
              name="status"
              value={form.status}
              onChange={handleChange}
              options={STATUS_OPTIONS}
              required
            />

            <Field
              label="Current Location"
              name="currentLocation"
              value={form.currentLocation}
              onChange={handleChange}
              placeholder="Enter current shipment location"
            />

            <TextAreaField
              label="Remarks"
              name="remarks"
              value={form.remarks}
              onChange={handleChange}
              placeholder="Enter any additional shipment remarks"
            />
          </div>
        </Section>

        {/* ================================================== */}
        {/* SUBMIT BUTTONS */}
        {/* ================================================== */}

        <div style={styles.buttonRow}>
          <button
            type="button"
            onClick={handleReset}
            disabled={loading}
            style={{
              ...styles.secondaryButton,
              opacity: loading ? 0.6 : 1,
              cursor: loading ? "not-allowed" : "pointer",
            }}
          >
            Reset Form
          </button>

          <button
            type="submit"
            disabled={loading}
            style={{
              ...styles.primaryButton,
              opacity: loading ? 0.7 : 1,
              cursor: loading ? "not-allowed" : "pointer",
            }}
          >
            {loading
              ? "Creating Shipment..."
              : form.shippingProvider === "Ekart"
                ? "Create Ekart Shipment"
                : "Create Shipment"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CreateBooking;
