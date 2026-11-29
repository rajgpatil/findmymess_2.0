import { Request, Response } from "express";
import axios from "axios";
import { razorpay } from "../config/razorpay.js";
import { publishPaymentSuccess } from "../config/payment.producer.js";
import { verifyRazorpaySignature } from "../config/verifyRazorpay.js";
import { logger } from "../logger/index.js";

export const createRazorpayOrder = async (req: Request, res: Response) => {
  const { orderId } = req.body;

  if (!orderId) {
    logger.warn("createRazorpayOrder requested without orderId");
    return res.status(400).json({ message: "orderId is required" });
  }

  logger.info({ orderId }, "Fetching order details for Razorpay order creation");
  const { data } = await axios.get(
    `${process.env.RESTAURANT_SERVICE}/api/order/payment/${orderId}`,
    {
      headers: {
        "x-internal-key": process.env.INTERNAL_SERVICE_KEY,
      },
    },
  );

  const razorpayOrder = await razorpay.orders.create({
    amount: data.amount * 100,
    currency: "INR",
    receipt: orderId,
  });

  logger.info(
    { orderId, razorpayOrderId: razorpayOrder.id, amount: data.amount },
    "Created Razorpay order successfully",
  );

  res.json({
    razorpayOrderId: razorpayOrder.id,
    key: process.env.RAZORPAY_KEY_ID,
  });
};

export const verifyRazorpayPayment = async (req: Request, res: Response) => {
  const {
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    orderId,
  } = req.body;

  logger.info({ orderId, razorpay_order_id, razorpay_payment_id }, "Verifying Razorpay payment");

  const isValid = verifyRazorpaySignature(
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
  );

  if (!isValid) {
    logger.warn(
      { orderId, razorpay_order_id, razorpay_payment_id },
      "Razorpay payment signature verification failed",
    );
    return res.status(400).json({
      message: "Payment verification failed",
    });
  }

  logger.info(
    { orderId, razorpay_payment_id },
    "Razorpay payment verified; publishing payment success event",
  );

  await publishPaymentSuccess({
    orderId,
    paymentId: razorpay_payment_id,
    provider: "razorpay",
  });

  res.json({
    message: "Payment verified successfully",
  });
};
