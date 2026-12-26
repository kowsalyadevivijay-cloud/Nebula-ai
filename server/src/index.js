import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import compression from "compression";

import { connectDB, isMongoConfigured } from "./config/db.js";
import { getRedisClient, isRedisConfigured } from "./config/redis.js";
import { initFirebaseAdmin, isFirebaseConfigured } from "./config/firebaseAdmin.js";
import { apiLimiter } from "./middleware/rateLimit.middleware.js";
import { requireAuth } from "./middleware/auth.middleware.js";
import { notFoundHandler, errorHandler } from "./middleware/error.middleware.js";
import authRoutes from "./modules/auth/auth.routes.js";
import { getMe } from "./modules/auth/auth.controller.js";
import chatRoutes from "./modules/chat/chat.routes.js";
import agentRoutes from "./modules/agent/agent.routes.js";
import ragRoutes from "./modules/rag/rag.routes.js";
import billingRoutes from "./modules/billing/billing.routes.js";
import { handleWebhook } from "./modules/billing/billing.controller.js";

const app = express();
const PORT = Number(process.env.PORT) || 8000;
const HOST = "0.0.0.0";
const isProd = process.env.NODE_ENV === "production";

function normalizeOrigin(url) {
  return String(url || "").trim().replace(/\/+$/, "");
}

const defaultDevOrigins = isProd
  ? []
  : ["http://localhost:5173", "http://127.0.0.1:5173"];
const envOrigins = (process.env.FRONTEND_URL || "")
  .split(",")
  .map(normalizeOrigin)
  .filter(Boolean);
const allowedOrigins = Array.from(new Set([...defaultDevOrigins, ...envOrigins]));

app.disable("x-powered-by");
app.set("trust proxy", 1);

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(normalizeOrigin(origin))) {
        return callback(null, true);
      }
      return callback(new Error("Origin not allowed by CORS"));
    },
    credentials: true,
    exposedHeaders: ["Server-Timing"],
  })
);

app.use(
  compression({
    filter(req, res) {
      if (
        req.path.includes("/stream") ||
        req.path.includes("/debate") ||
        req.path.includes("/flow") ||
        res.getHeader("Content-Type") === "text/event-stream"
      ) {
        return false;
      }
      return compression.filter(req, res);
    },
  })
);
app.use(cookieParser());
app.post(
  "/api/billing/webhook",
  express.raw({ type: "application/json" }),
  handleWebhook
);
app.use(express.json({ limit: "2mb" }));
app.use(morgan(isProd ? "combined" : "dev"));

app.use((req, res, next) => {
  const start = performance.now();
  const originalWriteHead = res.writeHead;
  res.writeHead = function writeHeadWithTiming(...args) {
    if (!res.headersSent) {
      const total = (performance.now() - start).toFixed(1);
      res.setHeader("Server-Timing", `total;dur=${total}`);
    }
    return originalWriteHead.apply(this, args);
  };
  next();
});

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    service: "Nebula AI API",
    health: "/api/health",
  });
});

app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    env: process.env.NODE_ENV || "development",
    uptimeSeconds: Math.round(process.uptime()),
    configured: {
      mongo: isMongoConfigured(),
      redis: isRedisConfigured(),
      firebase: isFirebaseConfigured(),
      groq: Boolean(process.env.GROQ_API_KEY?.trim()),
      gemini: Boolean(process.env.GEMINI_API_KEY?.trim()),
      tavily: Boolean(process.env.TAVILY_API_KEY?.trim()),
      cloudflare: Boolean(
        process.env.CLOUDFLARE_ACCOUNT_ID?.trim() &&
          process.env.CLOUDFLARE_API_TOKEN?.trim()
      ),
      cloudinary: Boolean(
        process.env.CLOUDINARY_CLOUD_NAME?.trim() &&
          process.env.CLOUDINARY_API_KEY?.trim() &&
          process.env.CLOUDINARY_API_SECRET?.trim()
      ),
      razorpay: Boolean(
        process.env.RAZORPAY_KEY_ID?.trim() &&
          process.env.RAZORPAY_KEY_SECRET?.trim()
      ),
    },
  });
});

app.use("/api", apiLimiter);
app.use("/api/auth", authRoutes);
app.get("/api/me", requireAuth, getMe);
app.use("/api/chat", chatRoutes);
app.use("/api/agent", agentRoutes);
app.use("/api/rag", ragRoutes);
app.use("/api/billing", billingRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

process.on("unhandledRejection", (reason) => {
  const message = reason instanceof Error ? reason.message : String(reason);
  console.error("[process] Unhandled promise rejection:", message);
});

process.on("uncaughtException", (err) => {
  const stackHead = String(err?.stack || "").split("\n").slice(0, 3).join(" | ");
  console.error("[process] Uncaught exception:", err?.message || err, stackHead);
  if (err?.code === "EADDRINUSE") {
    process.exit(1);
  }
});

async function bootstrap() {
  initFirebaseAdmin();
  getRedisClient();
  await connectDB();

  const server = app.listen(PORT, HOST, () => {
    console.log(`[server] Nebula AI API listening on http://${HOST}:${PORT}`);
  });

  const shutdown = (signal) => {
    console.log(`[server] Received ${signal}. Shutting down gracefully...`);
    server.close(() => {
      console.log("[server] HTTP server closed.");
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 8000).unref();
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

bootstrap().catch((err) => {
  console.error("[server] Fatal startup error:", err.message);
  process.exit(1);
});
