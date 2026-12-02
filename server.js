require("dotenv").config();
const path = require("path");
const express = require("express");
const session = require("express-session");

const { getDb } = require("./database");
const SQLiteSessionStore = require("./config/sessionStore");
const { apiNotFoundHandler, errorHandler } = require("./middleware/errorHandler");

const authRoutes = require("./routes/auth");
const userRoutes = require("./routes/users");
const materialRoutes = require("./routes/materials");
const priceRoutes = require("./routes/prices");
const pickupRoutes = require("./routes/pickups");
const dashboardRoutes = require("./routes/dashboard");

function createApp() {
  getDb();

  const app = express();
  const isProd = process.env.NODE_ENV === "production";
  const sessionSecret =
    process.env.SESSION_SECRET || "dev_only_waste_manager_fallback_secret";

  if (!process.env.SESSION_SECRET) {
    console.warn(
      "[Warning] SESSION_SECRET is not set in .env; using development fallback secret."
    );
  }

  app.disable("x-powered-by");

  // Basic security headers
  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    res.setHeader("Referrer-Policy", "same-origin");
    next();
  });

  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));

  app.use(
    session({
      name: "wm.sid",
      secret: sessionSecret,
      store: new SQLiteSessionStore({ ttlMs: 1000 * 60 * 60 * 24 }),
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: isProd,
        maxAge: 1000 * 60 * 60 * 24,
      },
    })
  );

  // Health check
  app.get("/api/health", (req, res) => {
    res.json({
      success: true,
      service: "Waste Manager (Kabadiwala Connect) API",
      status: "ok",
    });
  });

  // API routes
  app.use("/api/auth", authRoutes);
  app.use("/api/users", userRoutes);
  app.use("/api/materials", materialRoutes);
  app.use("/api/prices", priceRoutes);
  app.use("/api/pickups", pickupRoutes);
  app.use("/api/dashboard", dashboardRoutes);

  app.use("/api", apiNotFoundHandler);

  // Serve existing frontend files statically
  const frontendDir = path.resolve(__dirname, "..", "frontend");
  app.use(express.static(frontendDir));

  app.get("/", (req, res) => {
    res.sendFile(path.join(frontendDir, "index.html"));
  });

  app.use(errorHandler);
  return app;
}

function startServer(port = Number(process.env.PORT) || 3000) {
  const app = createApp();
  return new Promise((resolve) => {
    const server = app.listen(port, () => {
      resolve(server);
    });
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  startServer(port).then(() => {
    console.log(
      `Waste Manager server running at http://localhost:${port}`
    );
  });
}

module.exports = {
  createApp,
  startServer,
};
