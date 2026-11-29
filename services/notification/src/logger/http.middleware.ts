import type { Request, Response, NextFunction } from "express";
import { pinoHttp } from "pino-http";
import type { Logger } from "pino";
import { randomUUID } from "node:crypto";
import { runWithContext } from "./context.js";

export const createHttpLoggingMiddleware = (logger: Logger, serviceName: string = "notification") => {
  const pinoHttpMiddleware = pinoHttp({
    logger,
    genReqId: (req: any) => {
      return (req.headers?.["x-request-id"] as string) || randomUUID();
    },
    customLogLevel: (_req: any, res: any, err: any) => {
      if (res.statusCode >= 500 || err) return "error";
      if (res.statusCode >= 400) return "warn";
      return "info";
    },
    customSuccessMessage: (req: any, res: any) => {
      return `HTTP ${req.method} ${req.url} ${res.statusCode}`;
    },
    customErrorMessage: (req: any, res: any, err: any) => {
      return `HTTP ${req.method} ${req.url} failed with ${res.statusCode}: ${err?.message || err}`;
    },
    autoLogging: {
      ignore: (req: any) => req.url === "/health" || req.url === "/metrics",
    },
  });

  return (req: Request, res: Response, next: NextFunction) => {
    const correlationId = (req.headers["x-correlation-id"] as string) || randomUUID();
    const requestId = (req.headers["x-request-id"] as string) || randomUUID();

    res.setHeader("x-correlation-id", correlationId);
    res.setHeader("x-request-id", requestId);

    runWithContext(
      {
        correlationId,
        requestId,
        service: serviceName,
        userId: (req as any).user?._id || (req as any).user?.id,
        role: (req as any).user?.role,
      },
      () => {
        pinoHttpMiddleware(req as any, res as any, next);
      },
    );
  };
};
