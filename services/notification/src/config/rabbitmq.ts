import dotenv from "dotenv";
dotenv.config();
import amqp from "amqplib";
import { logger } from "../logger/index.js";

let channel: amqp.Channel;

export const NOTIFICATION_QUEUE =
  process.env.NOTIFICATION_QUEUE || "notification_email_queue";

export const connectRabbitMQ = async (): Promise<amqp.Channel> => {
  const rabbitUrl =
    process.env.RABBITMQ_URL || "amqp://admin:admin123@localhost:5672";

  try {
    const connection = await amqp.connect(rabbitUrl);
    channel = await connection.createChannel();

    await channel.assertQueue(NOTIFICATION_QUEUE, {
      durable: true,
    });

    // Fair dispatch: prevent prefetching more than 5 messages at once
    await channel.prefetch(5);

    logger.info(
      { queue: NOTIFICATION_QUEUE, prefetch: 5 },
      "Connected to RabbitMQ (notification service)",
    );

    return channel;
  } catch (err) {
    logger.error({ err }, "Failed to connect to RabbitMQ (notification service)");
    throw err;
  }
};

export const getChannel = (): amqp.Channel => channel;
