import { pinoHttp } from "pino-http";
import { randomUUID } from "node:crypto";
import { runWithContext } from "./context.js";
export const createHttpLoggingMiddleware = (logger, serviceName = "utils") => {
    const pinoHttpMiddleware = pinoHttp({
        logger,
        genReqId: (req) => {
            return req.headers?.["x-request-id"] || randomUUID();
        },
        customLogLevel: (_req, res, err) => {
            if (res.statusCode >= 500 || err)
                return "error";
            if (res.statusCode >= 400)
                return "warn";
            return "info";
        },
        customSuccessMessage: (req, res) => {
            return `HTTP ${req.method} ${req.url} ${res.statusCode}`;
        },
        customErrorMessage: (req, res, err) => {
            return `HTTP ${req.method} ${req.url} failed with ${res.statusCode}: ${err?.message || err}`;
        },
        autoLogging: {
            ignore: (req) => req.url === "/health" || req.url === "/metrics",
        },
    });
    return (req, res, next) => {
        const correlationId = req.headers["x-correlation-id"] || randomUUID();
        const requestId = req.headers["x-request-id"] || randomUUID();
        res.setHeader("x-correlation-id", correlationId);
        res.setHeader("x-request-id", requestId);
        runWithContext({
            correlationId,
            requestId,
            service: serviceName,
            userId: req.user?._id || req.user?.id,
            role: req.user?.role,
        }, () => {
            pinoHttpMiddleware(req, res, next);
        });
    };
};
