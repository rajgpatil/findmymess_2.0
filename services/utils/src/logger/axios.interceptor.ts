import type { AxiosInstance } from "axios";
import type { Logger } from "pino";
import { getCorrelationId, getRequestId } from "./context.js";

export const attachAxiosTracing = (client: AxiosInstance, logger?: Logger) => {
  client.interceptors.request.use((config) => {
    const correlationId = getCorrelationId();
    const requestId = getRequestId();

    if (correlationId) {
      config.headers = config.headers || {};
      config.headers["x-correlation-id"] = correlationId;
    }
    if (requestId) {
      config.headers = config.headers || {};
      config.headers["x-request-id"] = requestId;
    }

    if (logger) {
      logger.debug(
        {
          targetUrl: config.url,
          method: config.method?.toUpperCase(),
          correlationId,
        },
        "Outbound HTTP request initiated",
      );
    }

    return config;
  });

  client.interceptors.response.use(
    (response) => response,
    (error) => {
      if (logger) {
        logger.error(
          {
            targetUrl: error.config?.url,
            method: error.config?.method?.toUpperCase(),
            statusCode: error.response?.status,
            err: error.message,
          },
          "Outbound HTTP request failed",
        );
      }
      return Promise.reject(error);
    },
  );
};
