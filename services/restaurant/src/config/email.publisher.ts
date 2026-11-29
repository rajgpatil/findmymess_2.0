import { getChannel, NOTIFICATION_QUEUE } from "./rabbitmq.js";
import { sendToQueueWithTrace, logger } from "../logger/index.js";

export interface EmailNotificationEvent {
  idempotencyKey: string; // e.g. "order_65f1a2b3_status_accepted"
  type:
    | "ORDER_CONFIRMATION"
    | "RESTAURANT_NEW_ORDER"
    | "RIDER_ORDER_ASSIGNED"
    | "ORDER_STATUS_UPDATE";
  recipient: {
    email: string;
    name: string;
    role: "customer" | "seller" | "rider";
  };
  data: Record<string, any>;
  timestamp: string;
}

export const publishEmailNotification = async (
  event: EmailNotificationEvent,
): Promise<void> => {
  try {
    const channel = getChannel();
    if (!channel) {
      logger.warn("RabbitMQ channel not available for email notification");
      return;
    }

    sendToQueueWithTrace(
      channel,
      NOTIFICATION_QUEUE,
      event,
      { persistent: true },
      logger,
    );

    logger.info(
      {
        eventType: event.type,
        recipientEmail: event.recipient.email,
        idempotencyKey: event.idempotencyKey,
      },
      `Email event [${event.type}] published to queue for ${event.recipient.email}`,
    );
  } catch (error) {
    logger.error({ err: error, eventType: event.type }, "Failed to publish email notification event");
  }
};
