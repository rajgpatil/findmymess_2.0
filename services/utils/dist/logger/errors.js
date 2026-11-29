export const registerProcessErrorHandlers = (logger) => {
    process.on("unhandledRejection", (reason, promise) => {
        logger.fatal({
            err: reason instanceof Error ? reason : new Error(String(reason)),
            promise,
        }, "Unhandled Promise Rejection detected");
    });
    process.on("uncaughtException", (error) => {
        logger.fatal({ err: error }, "Uncaught Exception detected! Initiating graceful exit...");
        setTimeout(() => {
            process.exit(1);
        }, 500);
    });
};
