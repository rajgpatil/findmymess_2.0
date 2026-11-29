import amqp from "amqplib";
import { logger } from "../logger/index.js";

let channel: amqp.Channel;

export const NOTIFICATION_QUEUE =
  process.env.NOTIFICATION_QUEUE || "notification_email_queue";

export const connectRabbitMQ = async () => {
  try {
    const connection = await amqp.connect(process.env.RABBITMQ_URL!);
    channel = await connection.createChannel();
    await channel.assertQueue(process.env.PAYMENT_QUEUE!, {
      durable: true,
    });
    await channel.assertQueue(process.env.RIDER_QUEUE!, {
      durable: true,
    });
    await channel.assertQueue(NOTIFICATION_QUEUE, {
      durable: true,
    });

    logger.info(
      {
        paymentQueue: process.env.PAYMENT_QUEUE,
        riderQueue: process.env.RIDER_QUEUE,
        notificationQueue: NOTIFICATION_QUEUE,
      },
      "Connected to RabbitMQ (restaurant service)",
    );
  } catch (err) {
    logger.error({ err }, "Failed to connect to RabbitMQ (restaurant service)");
    throw err;
  }
};

export const getChannel = () => channel;
