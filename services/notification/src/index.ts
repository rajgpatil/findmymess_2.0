import express, { Request, Response } from "express";
import cors from "cors";
import dotenv from "dotenv";
import { connectRabbitMQ } from "./config/rabbitmq.js";
import { startEmailConsumer } from "./consumers/email.consumer.js";
import { renderTemplate, sendEmail } from "./services/email.service.js";
import {
  logger,
  createHttpLoggingMiddleware,
  registerProcessErrorHandlers,
} from "./logger/index.js";

dotenv.config();

// Register process crash and rejection safety handlers
registerProcessErrorHandlers(logger);

const app = express();
const PORT = process.env.PORT || 5007;

// Request logging middleware with trace context
app.use(createHttpLoggingMiddleware(logger, "notification"));

app.use(cors());
app.use(express.json());

// Health check endpoint
app.get("/health", (_req: Request, res: Response) => {
  res.json({
    status: "ok",
    service: "notification",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

// Direct test endpoint for template rendering / testing Resend email dispatch
app.post("/api/notification/test", async (req: Request, res: Response) => {
  const internalKey = req.headers["x-internal-key"];
  const isDev = process.env.NODE_ENV !== "production";

  if (!isDev && internalKey !== process.env.INTERNAL_SERVICE_KEY) {
    logger.warn("Forbidden attempt to call /api/notification/test");
    return res.status(403).json({ message: "Forbidden" });
  }

  const { to, templateName, data, subject } = req.body;

  if (!to || !templateName) {
    logger.warn("Missing 'to' or 'templateName' in test email endpoint");
    return res.status(400).json({
      message: "Both 'to' and 'templateName' are required.",
    });
  }

  try {
    const html = await renderTemplate(templateName, {
      ...(data || {}),
      currentYear: new Date().getFullYear(),
    });

    const result = await sendEmail({
      to,
      subject: subject || `Test Email: ${templateName}`,
      html,
    });

    logger.info({ to, templateName, resendId: result.id }, "Test email dispatched successfully");

    res.json({
      success: true,
      message: "Test email dispatched successfully",
      resendId: result.id,
    });
  } catch (err: any) {
    logger.error({ err, to, templateName }, "Test email dispatch error");
    res.status(500).json({
      success: false,
      error: err?.message || "Failed to dispatch email",
    });
  }
});

const startServer = async () => {
  try {
    logger.info("Starting Notification Microservice...");

    // Connect to RabbitMQ
    await connectRabbitMQ();

    // Start consuming email events
    await startEmailConsumer();

    app.listen(PORT, () => {
      logger.info({ port: PORT, env: process.env.NODE_ENV || "development" }, `Notification Service listening on ${PORT}`);
    });
  } catch (error) {
    logger.fatal({ err: error }, "Notification Service startup failed");
    process.exit(1);
  }
};

startServer();
