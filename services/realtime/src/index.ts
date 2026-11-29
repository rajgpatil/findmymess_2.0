import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import http from "http";
import { initSocket } from "./socket.js";
import internalRoute from "./routes/internal.js";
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
app.use(createHttpLoggingMiddleware(logger, "realtime"));

app.use(cors());
app.use(express.json());

// Health check endpoint
app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "realtime", uptime: process.uptime() });
});

app.use("/api/v1/internal", internalRoute);

const server = http.createServer(app);

initSocket(server);

const PORT = process.env.PORT || 5004;

server.listen(PORT, () => {
  logger.info({ port: PORT, env: process.env.NODE_ENV || "development" }, `Realtime service is running on port ${PORT}`);
});
