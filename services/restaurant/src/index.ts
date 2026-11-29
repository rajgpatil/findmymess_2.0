import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import axios from "axios";
import connectDB from "./config/db.js";
import restaurantRoutes from "./routes/restaraunt.js";
import itemRoutes from "./routes/menuitem.js";
import cartRoutes from "./routes/cart.js";
import addressRoutes from "./routes/address.js";
import orderRoutes from "./routes/order.js";
import { connectRabbitMQ } from "./config/rabbitmq.js";
import { startPaymentConsumer } from "./config/payment.consumer.js";
import {
  logger,
  createHttpLoggingMiddleware,
  registerProcessErrorHandlers,
  attachAxiosTracing,
} from "./logger/index.js";

dotenv.config();

// Register process crash and unhandled rejection safety handlers
registerProcessErrorHandlers(logger);

// Attach distributed trace context to outbound Axios requests
attachAxiosTracing(axios, logger);

await connectRabbitMQ();
await startPaymentConsumer();

const app = express();

// Request logging middleware with correlation ID & response time
app.use(createHttpLoggingMiddleware(logger, "restaurant"));

app.use(cors());
app.use(express.json());

// Health check endpoint
app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "restaurant", uptime: process.uptime() });
});

const PORT = process.env.PORT || 5001;

app.use("/api/restaurant", restaurantRoutes);
app.use("/api/item", itemRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/address", addressRoutes);
app.use("/api/order", orderRoutes);

app.listen(PORT, () => {
  logger.info({ port: PORT, env: process.env.NODE_ENV || "development" }, `Restaurant service is running on port ${PORT}`);
  connectDB();
});
