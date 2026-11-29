import type { Server, Socket } from "socket.io";
import type { Logger } from "pino";

export const attachSocketLogging = (io: Server, logger: Logger) => {
  io.on("connection", (socket: Socket) => {
    const user = socket.data?.user;
    const userId = user?._id || user?.id || "anonymous";

    logger.info(
      {
        socketId: socket.id,
        userId,
        rooms: Array.from(socket.rooms || []),
        ip: socket.handshake.address,
      },
      "Socket client connected",
    );

    socket.on("disconnect", (reason: string) => {
      logger.info(
        {
          socketId: socket.id,
          userId,
          reason,
        },
        "Socket client disconnected",
      );
    });

    socket.on("error", (error: any) => {
      logger.error(
        {
          socketId: socket.id,
          userId,
          err: error?.message || error,
        },
        "Socket client error encountered",
      );
    });
  });
};
