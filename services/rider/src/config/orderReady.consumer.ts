import axios from "axios";
import { Rider } from "../model/Rider.js";
import { getChannel } from "./rabbitmq.js";
import { logger, wrapConsumer } from "../logger/index.js";

export const startOrderReadyConsumer = async () => {
  const channel = getChannel();
  const queueName = process.env.ORDER_READY_QUEUE!;

  logger.info({ queue: queueName }, "Starting order ready consumer (rider service)");

  channel.consume(
    queueName,
    wrapConsumer(channel, queueName, "rider", logger, async (msg, correlationId) => {
      const event = JSON.parse(msg.content.toString());

      if (event.type !== "ORDER_READY_FOR_RIDER") {
        logger.debug({ eventType: event.type, correlationId }, "Skipping non-ORDER_READY_FOR_RIDER event");
        channel.ack(msg);
        return;
      }

      const { orderId, restaurantId, location } = event.data;

      logger.info({ orderId, restaurantId, location, correlationId }, "Searching for nearby available riders");

      const riders = await Rider.find({
        isAvailble: true,
        isVerified: true,
        location: {
          $near: {
            $geometry: location,
            $maxDistance: 500,
          },
        },
      });

      logger.info({ count: riders.length, orderId, correlationId }, `Found ${riders.length} nearby riders`);

      if (riders.length === 0) {
        logger.warn({ orderId, correlationId }, "No riders available nearby for order");
        channel.ack(msg);
        return;
      }

      for (const rider of riders) {
        try {
          await axios.post(
            `${process.env.REALTIME_SERVICE}/api/v1/internal/emit`,
            {
              event: "order:available",
              room: `user:${rider.userId}`,
              payload: { orderId, restaurantId },
            },
            {
              headers: {
                "x-internal-key": process.env.INTERNAL_SERVICE_KEY,
              },
            },
          );
          logger.info(
            { riderUserId: rider.userId, orderId, correlationId },
            `Notified rider ${rider.userId} successfully`,
          );
        } catch (error) {
          logger.error(
            { riderUserId: rider.userId, orderId, correlationId, err: error },
            `Failed to notify rider ${rider.userId}`,
          );
        }
      }

      channel.ack(msg);
    }),
  );
};
