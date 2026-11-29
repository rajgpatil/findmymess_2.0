import amqp from "amqplib";
import { logger } from "../logger/index.js";
let channel;
export const connectRabbitMQ = async () => {
    try {
        const connection = await amqp.connect(process.env.RABBITMQ_URL);
        channel = await connection.createChannel();
        await channel.assertQueue(process.env.PAYMENT_QUEUE, {
            durable: true,
        });
        logger.info({ paymentQueue: process.env.PAYMENT_QUEUE }, "Connected to RabbitMQ (utils service)");
    }
    catch (err) {
        logger.error({ err }, "Failed to connect to RabbitMQ (utils service)");
        throw err;
    }
};
export const getChannel = () => channel;
