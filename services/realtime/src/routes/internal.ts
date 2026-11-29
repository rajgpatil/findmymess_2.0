import express from "express";
import { getIO } from "../socket.js";
import { logger } from "../logger/index.js";

const router = express.Router();

router.post("/emit", (req, res) => {
  if (req.headers["x-internal-key"] !== process.env.INTERNAL_SERVICE_KEY) {
    logger.warn("Unauthorized attempt to access internal emit route");
    return res.status(403).json({
      message: "Forbidden",
    });
  }

  const { event, room, payload } = req.body;
  if (!event || !room) {
    logger.warn({ event, room }, "Missing event or room in internal emit request");
    return res.status(400).json({
      message: "event and room are required",
    });
  }

  const io = getIO();

  logger.info({ event, room, payloadSummary: payload ? Object.keys(payload) : [] }, "Emitting realtime event to room");

  io.to(room).emit(event, payload ?? {});

  return res.json({ success: true });
});

export default router;
