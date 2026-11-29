import amqp from "amqplib";
import { logger } from "../logger/index.js";

let channel: amqp.Channel;

export const connectRabbitMQ = async () => {
  try {
    const connection = await amqp.connect(process.env.RABBITMQ_URL!);

    channel = await connection.createChannel();

    await channel.assertQueue(process.env.RIDER_QUEUE!, {
      durable: true,
    });
    await channel.assertQueue(process.env.ORDER_READY_QUEUE!, {
      durable: true,
    });

    logger.info(
      {
        riderQueue: process.env.RIDER_QUEUE,
        orderReadyQueue: process.env.ORDER_READY_QUEUE,
      },
      "Connected to RabbitMQ (rider service)",
    );
  } catch (err) {
    logger.error({ err }, "Failed to connect to RabbitMQ (rider service)");
    throw err;
  }
};

export const getChannel = () => channel;
