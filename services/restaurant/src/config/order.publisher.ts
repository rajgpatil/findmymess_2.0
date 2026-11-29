import { getChannel } from "./rabbitmq.js";
import { sendToQueueWithTrace, logger } from "../logger/index.js";

export const publishEvent = async (type: string, data: any) => {
  const channel = getChannel();
  if (!channel) {
    logger.error("RabbitMQ channel not available for publishing order event");
    return;
  }

  sendToQueueWithTrace(
    channel,
    process.env.ORDER_READY_QUEUE!,
    { type, data },
    { persistent: true },
    logger,
  );
};
