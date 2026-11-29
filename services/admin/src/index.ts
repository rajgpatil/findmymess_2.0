import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import adminRoutes from "./routes/admin.js";
import {
  logger,
  createHttpLoggingMiddleware,
  registerProcessErrorHandlers,
} from "./logger/index.js";

dotenv.config();

// Register process safety handlers
registerProcessErrorHandlers(logger);

const app = express();

// HTTP request logging middleware
app.use(createHttpLoggingMiddleware(logger, "admin"));

app.use(cors());
app.use(express.json());

// Health check endpoint
app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "admin", uptime: process.uptime() });
});

app.use("/api/v1", adminRoutes);

const PORT = process.env.PORT || 5006;

app.listen(PORT, () => {
  logger.info({ port: PORT, env: process.env.NODE_ENV || "development" }, `Admin Service is running on port ${PORT}`);
});
