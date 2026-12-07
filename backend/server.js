
/* =========================================================
   SPEED EXPRESS API SERVER
   Express + MongoDB + JWT Authentication + Ekart Integration
========================================================= */

/* ---------------- DNS CONFIGURATION ---------------- */

const dns = require("dns");

dns.setServers(["8.8.8.8", "8.8.4.4"]);

/* ---------------- DEPENDENCIES ---------------- */

const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");

/* ---------------- ENVIRONMENT CONFIGURATION ---------------- */

dotenv.config();

/* ---------------- DATABASE ---------------- */

const connectDB = require("./config/db");

/* ---------------- API ROUTES ---------------- */

const shipmentRoutes = require("./routes/shipmentRoutes");
const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const ekartRoutes = require("./routes/ekartRoutes");
const delhiveryRoutes = require("./routes/delhiveryRoutes");

/* ---------------- EXPRESS APP ---------------- */

const app = express();

/* =========================================================
   CORS CONFIGURATION
========================================================= */

const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:3000",
  "https://speedexp.in",
  "https://www.speedexp.in",
];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests without an Origin header
      // such as server-to-server and health checks.
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      console.warn("CORS blocked origin:", origin);

      return callback(
        new Error(`CORS blocked this origin: ${origin}`)
      );
    },

    credentials: true,

    methods: [
      "GET",
      "POST",
      "PATCH",
      "PUT",
      "DELETE",
      "OPTIONS",
    ],

    allowedHeaders: [
      "Content-Type",
      "Authorization",
    ],
  })
);

/* =========================================================
   BODY PARSING
========================================================= */

app.use(express.json({ limit: "10mb" }));

app.use(
  express.urlencoded({
    extended: true,
    limit: "10mb",
  })
);

/* =========================================================
   ROOT API
========================================================= */

app.get("/", (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Speed Express API is running.",

    endpoints: {
      health: "GET /api/health",

      // Authentication
      login: "POST /api/auth/login",
      logout: "POST /api/auth/logout",
      currentUser: "GET /api/auth/me",
      changePassword: "PATCH /api/auth/change-password",

      // Admin
      users: "GET /api/admin/users",
      createUser: "POST /api/admin/users",
      updateUser: "PATCH /api/admin/users/:id",
      loginActivity: "GET /api/admin/login-activity",

      // Shipments
      shipments: "GET /api/shipments",
      createShipment: "POST /api/shipments",
      trackShipment: "GET /api/shipments/track/:identifier",

      // Ekart integration
      ekartCreate: "POST /api/ekart/create",
      ekartTrack: "GET /api/ekart/track/:id",
      ekartCancel: "DELETE /api/ekart/cancel/:id",
      ekartLabel: "GET /api/ekart/label/:id",
    },
  });
});

/* =========================================================
   HEALTH CHECK
========================================================= */

app.get("/api/health", (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Speed Express API is healthy.",
    timestamp: new Date().toISOString(),
  });
});

/* =========================================================
   API ROUTES
   Mount each router only once.
========================================================= */

/* ---------------- AUTH ROUTES ---------------- */

app.use("/api/auth", authRoutes);

/* ---------------- ADMIN ROUTES ---------------- */

app.use("/api/admin", adminRoutes);

/* ---------------- SHIPMENT ROUTES ---------------- */

app.use("/api/shipments", shipmentRoutes);

/* ---------------- EKART ROUTES ---------------- */

app.use("/api/ekart", ekartRoutes);

app.use("/api/delhivery", delhiveryRoutes);

/* =========================================================
   404 — ROUTE NOT FOUND
========================================================= */

app.use((req, res) => {
  return res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

/* =========================================================
   GLOBAL ERROR HANDLER
========================================================= */

app.use((err, req, res, next) => {
  console.error("SERVER ERROR:", err);

  // Do not send another response if headers were already sent.
  if (res.headersSent) {
    return next(err);
  }

  // CORS error
  if (
    err.message &&
    err.message.startsWith("CORS blocked")
  ) {
    return res.status(403).json({
      success: false,
      message: "This origin is not permitted by CORS.",
    });
  }

  // Invalid JSON request
  if (
    err instanceof SyntaxError &&
    err.status === 400 &&
    Object.prototype.hasOwnProperty.call(err, "body")
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON request body.",
    });
  }

  // General server error
  return res.status(500).json({
    success: false,
    message: "Internal server error.",

    error:
      process.env.NODE_ENV === "production"
        ? undefined
        : err.message,
  });
});

/* =========================================================
   START SERVER
========================================================= */

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    // Connect MongoDB before accepting requests.
    await connectDB();

    app.listen(PORT, () => {
      console.log("==============================================");
      console.log("          SPEED EXPRESS API SERVER");
      console.log("==============================================");

      console.log(`API running on port: ${PORT}`);

      console.log(
        `Local URL: http://localhost:${PORT}`
      );

      console.log(
        `Health: http://localhost:${PORT}/api/health`
      );

      console.log(
        `Login: http://localhost:${PORT}/api/auth/login`
      );

      console.log(
        `Shipments: http://localhost:${PORT}/api/shipments`
      );

      console.log(
        `Ekart: http://localhost:${PORT}/api/ekart`
      );

      console.log("==============================================");
    });
  } catch (error) {
    console.error(
      "Failed to start Speed Express API:",
      error.message
    );

    process.exit(1);
  }
};

/* ---------------- START APPLICATION ---------------- */

startServer();

/* ---------------- EXPORT APP ---------------- */

module.exports = app;
