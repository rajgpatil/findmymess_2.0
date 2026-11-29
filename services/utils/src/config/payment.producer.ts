import { getChannel } from "./rabbitmq.js";
import { sendToQueueWithTrace, logger } from "../logger/index.js";

export const publishPaymentSuccess = async (payload: {
  orderId: string;
  paymentId: string;
  provider: "razorpay" | "stripe";
}) => {
  const channel = getChannel();
  if (!channel) {
    logger.error("RabbitMQ channel not available for publishing payment success");
    return;
  }

  sendToQueueWithTrace(
    channel,
    process.env.PAYMENT_QUEUE!,
    {
      type: "PAYMENT_SUCCESS",
      data: payload,
    },
    { persistent: true },
    logger,
  );
};
