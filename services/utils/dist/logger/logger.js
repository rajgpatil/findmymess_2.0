import pino from "pino";
import { getCorrelationId, getRequestId } from "./context.js";
const isProduction = process.env.NODE_ENV === "production";
const defaultLogLevel = process.env.LOG_LEVEL || (isProduction ? "info" : "debug");
export const SENSITIVE_PATHS = [
    "req.headers.authorization",
    "req.headers.cookie",
    "req.headers['x-internal-key']",
    "password",
    "*.password",
    "confirmPassword",
    "*.confirmPassword",
    "token",
    "*.token",
    "refreshToken",
    "accessToken",
    "razorpay_signature",
    "*.razorpay_signature",
    "stripeToken",
    "creditCard",
    "cardNumber",
    "cvv",
    "cvc",
    "secret",
    "apiKey",
];
export const createLogger = (options = {}) => {
    const serviceName = options.serviceName || "utils";
    const logLevel = options.logLevel || defaultLogLevel;
    const pinoOptions = {
        name: serviceName,
        level: logLevel,
        timestamp: pino.stdTimeFunctions.isoTime,
        base: {
            service: serviceName,
            env: process.env.NODE_ENV || "development",
            pid: process.pid,
        },
        mixin() {
            const correlationId = getCorrelationId();
            const requestId = getRequestId();
            return {
                ...(correlationId ? { correlationId } : {}),
                ...(requestId ? { requestId } : {}),
            };
        },
        formatters: {
            level(label) {
                return { level: label };
            },
        },
        redact: {
            paths: SENSITIVE_PATHS,
            censor: "[REDACTED]",
        },
        serializers: {
            err: pino.stdSerializers.err,
            error: pino.stdSerializers.err,
            req: pino.stdSerializers.req,
            res: pino.stdSerializers.res,
        },
    };
    if (!isProduction && process.env.PINO_PRETTY !== "false") {
        try {
            return pino(pinoOptions, pino.transport({
                target: "pino-pretty",
                options: {
                    colorize: true,
                    translateTime: "SYS:yyyy-mm-dd HH:MM:ss.l",
                    ignore: "pid,hostname",
                },
            }));
        }
        catch {
            return pino(pinoOptions);
        }
    }
    return pino(pinoOptions);
};
export const logger = createLogger({ serviceName: "utils" });
