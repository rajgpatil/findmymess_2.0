import type { Logger } from "pino";

export const registerProcessErrorHandlers = (logger: Logger) => {
  process.on("unhandledRejection", (reason: any, promise: Promise<any>) => {
    logger.fatal(
      {
        err: reason instanceof Error ? reason : new Error(String(reason)),
        promise,
      },
      "Unhandled Promise Rejection detected",
    );
  });

  process.on("uncaughtException", (error: Error) => {
    logger.fatal(
      { err: error },
      "Uncaught Exception detected! Initiating graceful exit...",
    );
    setTimeout(() => {
      process.exit(1);
    }, 500);
  });
};
