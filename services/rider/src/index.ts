import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import axios from "axios";
import connectDB from "./config/db.js";
import riderRoutes from "./routes/rider.js";
import { connectRabbitMQ } from "./config/rabbitmq.js";
import { startOrderReadyConsumer } from "./config/orderReady.consumer.js";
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

await connectRabbitMQ();
startOrderReadyConsumer();

const app = express();

// Request logging middleware with trace context
app.use(createHttpLoggingMiddleware(logger, "rider"));

app.use(express.json());
app.use(cors());

// Health check endpoint
app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "rider", uptime: process.uptime() });
});

app.use("/api/rider", riderRoutes);

const PORT = process.env.PORT || 5005;

app.listen(PORT, () => {
  logger.info({ port: PORT, env: process.env.NODE_ENV || "development" }, `Rider service is running on port ${PORT}`);
  connectDB();
});
