import { Server } from "socket.io";
import http from "http";
import jwt from "jsonwebtoken";
import { logger } from "./logger/index.js";

let io: Server;

export const initSocket = (server: http.Server) => {
  io = new Server(server, {
    cors: {
      origin: "*",
    },
  });

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;

      if (!token) {
        logger.warn(
          { socketId: socket.id, ip: socket.handshake.address },
          "Socket authentication rejected: No token provided",
        );
        return next(new Error("Unauthorized"));
      }

      const decoded = jwt.verify(token, process.env.JWT_SEC!) as any;

      if (!decoded || !decoded.user) {
        logger.warn(
          { socketId: socket.id, ip: socket.handshake.address },
          "Socket authentication rejected: Token payload missing user",
        );
        return next(new Error("Unauthorized"));
      }

      socket.data.user = decoded.user;
      next();
    } catch (error: any) {
      logger.warn(
        { socketId: socket.id, ip: socket.handshake.address, err: error?.message },
        "Socket authentication failed: Invalid token",
      );
      next(new Error("Unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    const user = socket.data.user;

    if (!user) {
      logger.warn({ socketId: socket.id }, "Disconnecting socket without user session");
      socket.disconnect();
      return;
    }

    const userId = user._id;

    socket.join(`user:${userId}`);

    if (user.restaurantId) {
      socket.join(`restaurant:${user.restaurantId}`);
    }

    logger.info(
      {
        socketId: socket.id,
        userId,
        restaurantId: user.restaurantId,
        rooms: [...socket.rooms],
      },
      "Socket client connected and joined rooms",
    );

    socket.on("disconnect", (reason) => {
      logger.info(
        { socketId: socket.id, userId, reason },
        "Socket client disconnected",
      );
    });

    socket.on("error", (err) => {
      logger.error(
        { socketId: socket.id, userId, err },
        "Socket connection error",
      );
    });
  });

  return io;
};

export const getIO = () => {
  if (!io) {
    throw new Error("Socket.io not initialized");
  }

  return io;
};
