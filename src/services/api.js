
/* ============================================================
   SPEED EXPRESS - API SERVICE
   File: src/services/api.js

   Supports:
   - Authentication
   - Backend health check
   - Manual shipment booking
   - Ekart shipment booking
   - Shipment tracking and updates
   - Shipment history management
   - Supporting document upload/view/download
   - Manual shipping labels
   - Ekart shipping labels
   - Shipment deletion
============================================================ */


/* ============================================================
   API CONFIGURATION
============================================================ */

export const API_URL = (
  import.meta.env.VITE_API_URL ||
  "https://api.speedexp.in/api"
).replace(/\/+$/, "");


/* ============================================================
   LOGIN SESSION
============================================================ */

const getLoginUser = () => {
  try {
    const savedUser = localStorage.getItem("speedExpressAdmin");

    if (!savedUser) return null;

    return JSON.parse(savedUser);
  } catch (error) {
    console.error("Unable to read login user:", error);
    return null;
  }
};


const getAuthToken = () => {
  const user = getLoginUser();

  return (
    user?.token ||
    user?.accessToken ||
    user?.authToken ||
    localStorage.getItem("speedExpressToken") ||
    localStorage.getItem("speedExpressToken") ||
    ""
  );
};


const getAuthHeaders = () => {
  const token = getAuthToken();

  return token
    ? {
        Authorization: `Bearer ${token}`,
      }
    : {};
};


/* ============================================================
   RESPONSE PARSER
============================================================ */

const parseResponse = async (response) => {
  const contentType = response.headers.get("content-type") || "";

  if (response.status === 204) {
    return null;
  }

  if (contentType.includes("application/json")) {
    return response.json();
  }

  return response.text();
};


/* ============================================================
   COMMON API REQUEST
============================================================ */

export const fetchApi = async (
  url,
  options = {},
  authRequired = false
) => {
  const headers = {
    Accept: "application/json",
    ...(authRequired ? getAuthHeaders() : {}),
    ...(options.headers || {}),
  };

  const requestOptions = {
    ...options,
    headers,
  };

  // Browser automatically sets multipart boundary for FormData.
  if (requestOptions.body instanceof FormData) {
    delete requestOptions.headers["Content-Type"];
  }

  const response = await fetch(url, requestOptions);

  const result = await parseResponse(response);

  if (!response.ok) {
    const errorMessage =
      result?.message ||
      result?.error ||
      (typeof result === "string" ? result : "") ||
      `Request failed with status ${response.status}`;

    const error = new Error(errorMessage);

    error.status = response.status;
    error.data = result;

    throw error;
  }

  return result;
};


/* ============================================================
   COMMON PDF / FILE REQUEST
============================================================ */

const fetchPdf = async (url, options = {}, authRequired = true) => {
  const headers = {
    Accept: "application/pdf",
    ...(authRequired ? getAuthHeaders() : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let message = `File request failed with status ${response.status}`;

    try {
      const errorData = await response.json();
      message = errorData?.message || errorData?.error || message;
    } catch {
      // Keep the default error message.
    }

    const error = new Error(message);
    error.status = response.status;

    throw error;
  }

  const contentType = response.headers.get("content-type") || "";

  // Do not download JSON or HTML responses as PDF files.
  if (
    !contentType.includes("application/pdf") &&
    !contentType.includes("application/octet-stream")
  ) {
    let message =
      "The server did not return a PDF file. Check the backend label endpoint.";

    if (contentType.includes("application/json")) {
      try {
        const data = await response.json();

        message =
          data?.message ||
          data?.error ||
          message;
      } catch {
        // Keep default message.
      }
    }

    throw new Error(message);
  }

  return response.blob();
};


/* ============================================================
   FILE DOWNLOAD HELPER
============================================================ */

const saveBlob = (blob, filename = "speed-express-document.pdf") => {
  if (!(blob instanceof Blob)) {
    throw new Error("Invalid file received from server.");
  }

  const fileUrl = window.URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = fileUrl;
  link.download = filename;

  document.body.appendChild(link);
  link.click();

  document.body.removeChild(link);

  window.URL.revokeObjectURL(fileUrl);
};


/* ============================================================
   FILE VIEW HELPER
============================================================ */

const openBlob = (blob) => {
  if (!(blob instanceof Blob)) {
    throw new Error("Invalid file received from server.");
  }

  const fileUrl = window.URL.createObjectURL(blob);

  const newWindow = window.open(fileUrl, "_blank");

  if (!newWindow) {
    window.URL.revokeObjectURL(fileUrl);

    throw new Error(
      "Your browser blocked the file preview. Please allow pop-ups."
    );
  }

  // Keep the object URL alive while the new tab loads the document.
  setTimeout(() => {
    window.URL.revokeObjectURL(fileUrl);
  }, 60000);

  return newWindow;
};


/* ============================================================
   BACKEND HEALTH CHECK
============================================================ */

export const checkBackendHealth = async () => {
  return fetchApi(
    `${API_URL}/health`,
    {
      method: "GET",
    },
    false
  );
};


/* ============================================================
   CREATE MANUAL SPEED EXPRESS SHIPMENT
============================================================ */

export const createShipment = async (shipmentData) => {
  if (!shipmentData || typeof shipmentData !== "object") {
    throw new Error("Valid shipment information is required.");
  }

  return fetchApi(
    `${API_URL}/shipments`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(shipmentData),
    },
    true
  );
};


/* ============================================================
   GET ALL SHIPMENTS
============================================================ */

export const getAllShipments = async () => {
  return fetchApi(
    `${API_URL}/shipments`,
    {
      method: "GET",
    },
    true
  );
};


/* ============================================================
   TRACK SHIPMENT
   Public tracking by tracking number or AWD number.
============================================================ */

export const trackShipment = async (trackingNumber) => {
  if (!trackingNumber) {
    throw new Error("Tracking number is required.");
  }

  return fetchApi(
    `${API_URL}/shipments/${encodeURIComponent(
      trackingNumber.trim()
    )}`,
    {
      method: "GET",
    },
    false
  );
};


/* ============================================================
   UPDATE SHIPMENT
============================================================ */

export const updateShipment = async (
  trackingNumber,
  shipmentData
) => {
  if (!trackingNumber) {
    throw new Error("Tracking number is required.");
  }

  return fetchApi(
    `${API_URL}/shipments/${encodeURIComponent(trackingNumber)}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(shipmentData),
    },
    true
  );
};



/* ============================================================
   UPDATE SHIPMENT STATUS
   Supports object payload and positional arguments.
   Supports optional proof-file upload.
============================================================ */

export const updateShipmentStatus = async (
  trackingNumber,
  statusOrPayload,
  location = "",
  remarks = "",
  eventDateTime = "",
  proofFile = null
) => {
  if (!trackingNumber) {
    throw new Error("Tracking number is required.");
  }

  // Support the object format used by Status.jsx
  // and the older positional argument format.
  const payload =
    statusOrPayload && typeof statusOrPayload === "object"
      ? statusOrPayload
      : {
          status: statusOrPayload,
          location,
          remarks,
          eventDateTime,
          proofFile,
        };

  const status = payload.status;

  const currentLocation = String(
    payload.location || payload.currentLocation || ""
  ).trim();

  if (!status) {
    throw new Error("Shipment status is required.");
  }

  if (!currentLocation) {
    throw new Error("Please enter the current shipment location.");
  }

  const formData = new FormData();

  formData.append("status", status);
  formData.append("location", currentLocation);
  formData.append("currentLocation", currentLocation);
  formData.append("remarks", payload.remarks || "");
  formData.append(
    "eventDateTime",
    payload.eventDateTime || ""
  );

  if (payload.proofFile) {
    formData.append("proofFile", payload.proofFile);
  }

  if (payload.visibleToCustomer !== undefined) {
    formData.append(
      "visibleToCustomer",
      String(payload.visibleToCustomer)
    );
  }

  return fetchApi(
    `${API_URL}/shipments/${encodeURIComponent(
      trackingNumber
    )}/status`,
    {
      method: "PATCH",
      body: formData,
    },
    true
  );
};

/* ============================================================
   UPDATE SHIPMENT HISTORY ENTRY
============================================================ */

export const updateShipmentHistoryEntry = async (
  trackingNumber,
  historyId,
  historyData = {},
  proofFile = null
) => {
  if (!trackingNumber || !historyId) {
    throw new Error(
      "Tracking number and history ID are required."
    );
  }

  const formData = new FormData();

  Object.entries(historyData).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      formData.append(key, value);
    }
  });

  if (proofFile) {
    formData.append("proofFile", proofFile);
  }

  return fetchApi(
    `${API_URL}/shipments/${encodeURIComponent(
      trackingNumber
    )}/history/${encodeURIComponent(historyId)}`,
    {
      method: "PATCH",
      body: formData,
    },
    true
  );
};


/* ============================================================
   DELETE SHIPMENT HISTORY ENTRY
============================================================ */

export const deleteShipmentHistoryEntry = async (
  trackingNumber,
  historyId
) => {
  if (!trackingNumber || !historyId) {
    throw new Error(
      "Tracking number and history ID are required."
    );
  }

  return fetchApi(
    `${API_URL}/shipments/${encodeURIComponent(
      trackingNumber
    )}/history/${encodeURIComponent(historyId)}`,
    {
      method: "DELETE",
    },
    true
  );
};


/* ============================================================
   SUPPORTING DOCUMENT URL
============================================================ */

export const getSupportingDocumentUrl = (
  trackingNumber,
  documentId,
  action = "view"
) => {
  if (!trackingNumber || !documentId) {
    throw new Error(
      "Tracking number and document ID are required."
    );
  }

  const validAction =
    action === "download" ? "download" : "view";

  return (
    `${API_URL}/shipments/${encodeURIComponent(trackingNumber)}` +
    `/documents/${encodeURIComponent(documentId)}/${validAction}`
  );
};


/* ============================================================
   FETCH SUPPORTING DOCUMENT
============================================================ */

export const fetchSupportingDocument = async (
  trackingNumber,
  documentId
) => {
  const url = getSupportingDocumentUrl(
    trackingNumber,
    documentId,
    "view"
  );

  const headers = {
    ...getAuthHeaders(),
  };

  const response = await fetch(url, {
    method: "GET",
    headers,
  });

  if (!response.ok) {
    let message = "Unable to retrieve supporting document.";

    try {
      const data = await response.json();
      message = data?.message || message;
    } catch {
      // Keep default error.
    }

    throw new Error(message);
  }

  return response.blob();
};


/* ============================================================
   VIEW SUPPORTING DOCUMENT
============================================================ */

export const viewSupportingDocument = async (
  trackingNumber,
  documentId
) => {
  const blob = await fetchSupportingDocument(
    trackingNumber,
    documentId
  );

  return openBlob(blob);
};


/* ============================================================
   DOWNLOAD SUPPORTING DOCUMENT
============================================================ */

export const downloadSupportingDocument = async (
  trackingNumber,
  documentId,
  filename = "shipment-document"
) => {
  const blob = await fetchSupportingDocument(
    trackingNumber,
    documentId
  );

  const extension =
    blob.type === "application/pdf" ? ".pdf" : "";

  saveBlob(blob, `${filename}${extension}`);
};


/* ============================================================
   DELETE SHIPMENT
============================================================ */

export const deleteShipment = async (trackingNumber) => {
  if (!trackingNumber) {
    throw new Error("Tracking number is required.");
  }

  return fetchApi(
    `${API_URL}/shipments/${encodeURIComponent(
      trackingNumber
    )}`,
    {
      method: "DELETE",
    },
    true
  );
};


/* ============================================================
   MANUAL SHIPPING LABEL - GET PDF
============================================================ */

export const getShippingLabel = async (identifier) => {
  if (!identifier) {
    throw new Error(
      "Tracking number or AWD number is required."
    );
  }

  return fetchPdf(
    `${API_URL}/shipments/${encodeURIComponent(
      identifier
    )}/label`,
    {
      method: "GET",
    },
    true
  );
};


/* ============================================================
   MANUAL SHIPPING LABEL - DOWNLOAD
============================================================ */

export const downloadShippingLabel = async (identifier) => {
  const blob = await getShippingLabel(identifier);

  saveBlob(
    blob,
    `SpeedExpress-Label-${identifier}.pdf`
  );

  return true;
};


/* ============================================================
   MANUAL SHIPPING LABEL - VIEW
============================================================ */

export const viewManualShippingLabel = async (identifier) => {
  const blob = await getShippingLabel(identifier);

  return openBlob(blob);
};


/* ============================================================
   MANUAL SHIPPING LABEL - PRINT
============================================================ */

export const printShippingLabel = async (identifier) => {
  const blob = await getShippingLabel(identifier);

  const fileUrl = window.URL.createObjectURL(blob);

  const printWindow = window.open(fileUrl, "_blank");

  if (!printWindow) {
    window.URL.revokeObjectURL(fileUrl);

    throw new Error(
      "Your browser blocked the print window. Please allow pop-ups."
    );
  }

  printWindow.addEventListener("load", () => {
    printWindow.focus();
    printWindow.print();
  });

  setTimeout(() => {
    window.URL.revokeObjectURL(fileUrl);
  }, 60000);

  return true;
};


/* ============================================================
   EKART - CREATE SHIPMENT
   Backend route:
   POST /api/ekart/create

   Expected request:
   {
     shipmentId: "MongoDB shipment ID",
     ekartPayload: { ... }
   }
============================================================ */

export const createEkartShipment = async (
  shipmentId,
  ekartPayload
) => {
  if (!shipmentId) {
    throw new Error(
      "Speed Express shipment ID is required."
    );
  }

  if (
    !ekartPayload ||
    typeof ekartPayload !== "object" ||
    Array.isArray(ekartPayload)
  ) {
    throw new Error(
      "Valid Ekart shipment details are required."
    );
  }

  return fetchApi(
    `${API_URL}/ekart/create`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        shipmentId,
        ekartPayload,
      }),
    },
    true
  );
};


/* ============================================================
   EKART - TRACK SHIPMENT
   Backend route:
   GET /api/ekart/track/:id
============================================================ */

export const trackEkartShipment = async (identifier) => {
  if (!identifier) {
    throw new Error(
      "Ekart tracking ID or waybill is required."
    );
  }

  return fetchApi(
    `${API_URL}/ekart/track/${encodeURIComponent(identifier)}`,
    {
      method: "GET",
    },
    true
  );
};


/* ============================================================
   EKART - CANCEL SHIPMENT
   Backend route:
   DELETE /api/ekart/cancel/:id
============================================================ */

export const cancelEkartShipment = async (identifier) => {
  if (!identifier) {
    throw new Error(
      "Ekart shipment ID is required."
    );
  }

  return fetchApi(
    `${API_URL}/ekart/cancel/${encodeURIComponent(identifier)}`,
    {
      method: "DELETE",
    },
    true
  );
};


/* ============================================================
   EKART - GET LABEL PDF
   Backend must return actual PDF bytes.
============================================================ */

export const getEkartLabel = async (shipmentId) => {
  if (!shipmentId) {
    throw new Error(
      "Ekart shipment ID is required."
    );
  }

  return fetchPdf(
    `${API_URL}/ekart/label/${encodeURIComponent(shipmentId)}`,
    {
      method: "GET",
    },
    true
  );
};


/* ============================================================
   EKART - DOWNLOAD LABEL
============================================================ */

export const downloadEkartLabel = async (shipmentId) => {
  const blob = await getEkartLabel(shipmentId);

  saveBlob(
    blob,
    `SpeedExpress-Ekart-Label-${shipmentId}.pdf`
  );

  return true;
};


/* ============================================================
   EKART - VIEW LABEL
============================================================ */

export const viewEkartLabel = async (shipmentId) => {
  const blob = await getEkartLabel(shipmentId);

  return openBlob(blob);
};


/* ============================================================
   GENERIC SHIPMENT LABEL
   Provider:
   - Manual
   - Ekart

   Manual identifier = tracking number / AWD number
   Ekart identifier = MongoDB shipment ID
============================================================ */

export const downloadShipmentLabel = async (
  identifier,
  provider = "Manual"
) => {
  if (!identifier) {
    throw new Error("Shipment identifier is required.");
  }

  if (
    String(provider).toLowerCase() === "ekart"
  ) {
    return downloadEkartLabel(identifier);
  }

  return downloadShippingLabel(identifier);
};


/* ============================================================
   GENERIC VIEW SHIPMENT LABEL
============================================================ */

export const viewShipmentLabel = async (
  identifier,
  provider = "Manual"
) => {
  if (!identifier) {
    throw new Error("Shipment identifier is required.");
  }

  if (
    String(provider).toLowerCase() === "ekart"
  ) {
    return viewEkartLabel(identifier);
  }

  return viewManualShippingLabel(identifier);
};


export const checkDelhiveryPincode = async (pincode) => {
  const cleanPincode = String(pincode || "").trim();

  if (!/^\d{6}$/.test(cleanPincode)) {
    throw new Error("Enter a valid 6-digit pincode.");
  }

  return fetchApi(
    `${API_URL}/delhivery/pincode?pincode=${encodeURIComponent(cleanPincode)}`,
    { method: "GET" },
    false
  );
};

/* ============================================================
   DEFAULT API EXPORT
============================================================ */

const api = {
  API_URL,

  // Health
  checkBackendHealth,

  // Shipment
  createShipment,
  getAllShipments,
  trackShipment,
  updateShipment,
  updateShipmentStatus,
  deleteShipment,

  // Shipment history
  updateShipmentHistoryEntry,
  deleteShipmentHistoryEntry,

  // Supporting documents
  getSupportingDocumentUrl,
  fetchSupportingDocument,
  viewSupportingDocument,
  downloadSupportingDocument,

  // Manual labels
  getShippingLabel,
  downloadShippingLabel,
  viewManualShippingLabel,
  printShippingLabel,

  // Ekart
  createEkartShipment,
  trackEkartShipment,
  cancelEkartShipment,
  getEkartLabel,
  downloadEkartLabel,
  viewEkartLabel,

  // Generic labels
  downloadShipmentLabel,
  viewShipmentLabel,
};

export default api;
