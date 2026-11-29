import express from "express";
import dotenv from "dotenv";
import cloudinary from "cloudinary";
import cors from "cors";
import axios from "axios";
import uploadRoutes from "./routes/cloudinary.js";
import paymentRoutes from "./routes/payment.js";
import { connectRabbitMQ } from "./config/rabbitmq.js";
import {
  logger,
  createHttpLoggingMiddleware,
  registerProcessErrorHandlers,
  attachAxiosTracing,
} from "./logger/index.js";

dotenv.config();

// Register process crash and unhandled rejection safety handlers
registerProcessErrorHandlers(logger);

// Attach trace headers to outbound Axios calls
attachAxiosTracing(axios, logger);

connectRabbitMQ();

const app = express();

// Request logging middleware with trace context
app.use(createHttpLoggingMiddleware(logger, "utils"));

app.use(cors());

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

const { CLOUD_NAME, CLOUD_API_KEY, CLOUD_SECRET_KEY } = process.env;

if (!CLOUD_NAME || !CLOUD_API_KEY || !CLOUD_SECRET_KEY) {
  throw new Error("Missing Cloudinary environment variables");
}

cloudinary.v2.config({
  cloud_name: CLOUD_NAME,
  api_key: CLOUD_API_KEY,
  api_secret: CLOUD_SECRET_KEY,
});

// Health check endpoint
app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "utils", uptime: process.uptime() });
});

app.use("/api", uploadRoutes);
app.use("/api/payment", paymentRoutes);

const PORT = process.env.PORT || 5002;

app.listen(PORT, () => {
  logger.info({ port: PORT, env: process.env.NODE_ENV || "development" }, `Utils service is running on port ${PORT}`);
});
