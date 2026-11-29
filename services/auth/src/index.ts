import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import axios from "axios";
import connectDB from "./config/db";
import authRoute from "./routes/auth";
import {
  logger,
  createHttpLoggingMiddleware,
  registerProcessErrorHandlers,
  attachAxiosTracing,
} from "./logger";

dotenv.config();

// Register global unhandled error safety handlers
registerProcessErrorHandlers(logger);

// Attach trace headers to outbound Axios calls
attachAxiosTracing(axios, logger);

const app = express();

// Request logging middleware with trace context
app.use(createHttpLoggingMiddleware(logger, "auth"));

app.use(cors());
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "auth", uptime: process.uptime() });
});

app.use("/api/auth", authRoute);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  logger.info({ port: PORT, env: process.env.NODE_ENV || "development" }, `Auth service is running on port ${PORT}`);
  connectDB();
});
