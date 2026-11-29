import { randomUUID } from "node:crypto";
import { getCorrelationId, getRequestId, runWithContext } from "./context.js";
export const sendToQueueWithTrace = (channel, queue, content, options = {}, logger) => {
    const correlationId = getCorrelationId() || randomUUID();
    const requestId = getRequestId() || randomUUID();
    const buffer = Buffer.isBuffer(content)
        ? content
        : Buffer.from(JSON.stringify(content));
    const publishOptions = {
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
        logger.info({
            queue,
            correlationId,
            messageSizeBytes: buffer.length,
        }, `Published message to queue: ${queue}`);
    }
    return sent;
};
export const wrapConsumer = (channel, queueName, serviceName, logger, handler) => {
    return async (msg) => {
        if (!msg)
            return;
        const correlationId = msg.properties.correlationId ||
            msg.properties.headers?.["x-correlation-id"] ||
            randomUUID();
        const requestId = msg.properties.headers?.["x-request-id"] ||
            randomUUID();
        const startTime = Date.now();
        await runWithContext({ correlationId, requestId, service: serviceName }, async () => {
            logger.info({
                queue: queueName,
                correlationId,
                routingKey: msg.fields.routingKey,
                deliveryTag: msg.fields.deliveryTag,
            }, `Received RabbitMQ message from ${queueName}`);
            try {
                await handler(msg, correlationId);
                const durationMs = Date.now() - startTime;
                logger.info({ queue: queueName, correlationId, durationMs }, `Successfully processed and acknowledged message from ${queueName}`);
            }
            catch (err) {
                const durationMs = Date.now() - startTime;
                logger.error({ queue: queueName, correlationId, durationMs, err }, `Error processing message from ${queueName}`);
                throw err;
            }
        });
    };
};
