import type { Channel, Options, ConsumeMessage } from "amqplib";
import { randomUUID } from "node:crypto";
import type { Logger } from "pino";
import { getCorrelationId, getRequestId, runWithContext } from "./context.js";

export const sendToQueueWithTrace = (
  channel: Channel,
  queue: string,
  content: Buffer | Record<string, any>,
  options: Options.Publish = {},
  logger?: Logger,
): boolean => {
  const correlationId = getCorrelationId() || randomUUID();
  const requestId = getRequestId() || randomUUID();

  const buffer = Buffer.isBuffer(content)
    ? content
    : Buffer.from(JSON.stringify(content));

  const publishOptions: Options.Publish = {
    ...options,
    persistent: options.persistent ?? true,
    correlationId,
    headers: {
      ...(options.headers || {}),
      "x-correlation-id": correlationId,
      "x-request-id": requestId,
    },
  };

  const sent = channel.sendToQueue(queue, buffer, publishOptions);

  if (logger) {
    logger.info(
      {
        queue,
        correlationId,
        messageSizeBytes: buffer.length,
      },
      `Published message to queue: ${queue}`,
    );
  }

  return sent;
};

export const wrapConsumer = (
  channel: Channel,
  queueName: string,
  serviceName: string,
  logger: Logger,
  handler: (msg: ConsumeMessage, correlationId: string) => Promise<void>,
) => {
  return async (msg: ConsumeMessage | null) => {
    if (!msg) return;

    const correlationId =
      (msg.properties.correlationId as string) ||
      (msg.properties.headers?.["x-correlation-id"] as string) ||
      randomUUID();

    const requestId =
      (msg.properties.headers?.["x-request-id"] as string) ||
      randomUUID();

    const startTime = Date.now();

    await runWithContext(
      { correlationId, requestId, service: serviceName },
      async () => {
        logger.info(
          {
            queue: queueName,
            correlationId,
            routingKey: msg.fields.routingKey,
            deliveryTag: msg.fields.deliveryTag,
          },
          `Received RabbitMQ message from ${queueName}`,
        );

        try {
          await handler(msg, correlationId);
          const durationMs = Date.now() - startTime;
          logger.info(
            { queue: queueName, correlationId, durationMs },
            `Successfully processed and acknowledged message from ${queueName}`,
          );
        } catch (err: any) {
          const durationMs = Date.now() - startTime;
          logger.error(
            { queue: queueName, correlationId, durationMs, err },
            `Error processing message from ${queueName}`,
          );
          throw err;
        }
      },
    );
  };
};
