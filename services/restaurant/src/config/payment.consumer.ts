import axios from "axios";
import mongoose from "mongoose";
import { getChannel } from "./rabbitmq.js";
import Order from "../models/Order.js";
import Restaurant from "../models/Restaurant.js";
import { publishEmailNotification } from "./email.publisher.js";
import { logger, wrapConsumer } from "../logger/index.js";

export const startPaymentConsumer = async () => {
  const channel = getChannel();
  const queueName = process.env.PAYMENT_QUEUE!;

  channel.consume(
    queueName,
    wrapConsumer(channel, queueName, "restaurant", logger, async (msg, correlationId) => {
      const event = JSON.parse(msg.content.toString());

      if (event.type !== "PAYMENT_SUCCESS") {
        logger.debug({ eventType: event.type, correlationId }, "Skipping non-PAYMENT_SUCCESS event");
        channel.ack(msg);
        return;
      }

      const { orderId } = event.data;

      const order = await Order.findOneAndUpdate(
        {
          _id: orderId,
          paymentStatus: { $ne: "paid" },
        },
        {
          $set: {
            paymentStatus: "paid",
            status: "placed",
          },
          $unset: {
            expiresAt: 1,
          },
        },
        { new: true },
      );

      if (!order) {
        logger.warn({ orderId, correlationId }, "Order not found or already paid; acknowledging message");
        channel.ack(msg);
        return;
      }

      logger.info(
        {
          orderId: order._id,
          restaurantId: order.restaurantId,
          totalAmount: order.totalAmount,
          correlationId,
        },
        "Order payment confirmed and marked as placed",
      );

      // Emit realtime event to restaurant
      try {
        await axios.post(
          `${process.env.REALTIME_SERVICE}/api/v1/internal/emit`,
          {
            event: "order:new",
            room: `restaurant:${order.restaurantId}`,
            payload: {
              orderId: order._id,
            },
          },
          {
            headers: {
              "x-internal-key": process.env.INTERNAL_SERVICE_KEY,
            },
          },
        );
        logger.debug({ orderId: order._id, correlationId }, "Emitted order:new event to realtime service");
      } catch (err: any) {
        logger.error({ err, orderId: order._id, correlationId }, "Failed to emit order:new to realtime service");
      }

      // 1. Publish ORDER_CONFIRMATION notification event for customer
      if (order.customerEmail) {
        await publishEmailNotification({
          idempotencyKey: `order_${order._id}_confirmation`,
          type: "ORDER_CONFIRMATION",
          recipient: {
            email: order.customerEmail,
            name: order.customerName || "Customer",
            role: "customer",
          },
          data: {
            orderId: order._id.toString(),
            customerName: order.customerName || "Customer",
            restaurantName: order.restaurantName,
            items: (order.items || []).map((item) => ({
              name: item.name,
              price: item.price,
              quantity: item.quauntity,
              total: item.price * item.quauntity,
            })),
            subtotal: order.subtotal,
            deliveryFee: order.deliveryFee,
            platformFee: order.platfromFee,
            totalAmount: order.totalAmount,
            deliveryAddress: order.deliveryAddress?.fromattedAddress || "",
            customerPhone: order.deliveryAddress?.mobile
              ? String(order.deliveryAddress.mobile)
              : "",
            paymentMethod: order.paymentMethod,
            createdAt: order.createdAt
              ? new Date(order.createdAt).toISOString()
              : new Date().toISOString(),
          },
          timestamp: new Date().toISOString(),
        });
      }

      // 2. Publish RESTAURANT_NEW_ORDER notification event for restaurant owner
      const restaurant = await Restaurant.findById(order.restaurantId);
      let ownerEmail = restaurant?.ownerEmail;
      let ownerName = restaurant?.ownerName || restaurant?.name;

      if (!ownerEmail && restaurant?.ownerId) {
        try {
          const userDoc = await mongoose.connection.collection("users").findOne({
            $or: [
              { _id: new mongoose.Types.ObjectId(restaurant.ownerId) },
              { _id: restaurant.ownerId as any },
            ],
          });
          if (userDoc?.email) {
            ownerEmail = userDoc.email;
            ownerName = userDoc.name || ownerName;
            // Backfill restaurant document
            await Restaurant.updateOne(
              { _id: restaurant._id },
              { $set: { ownerEmail, ownerName } },
            );
          }
        } catch (lookupErr) {
          logger.warn({ lookupErr, correlationId }, "Failed to look up restaurant owner details");
        }
      }

      if (ownerEmail) {
        await publishEmailNotification({
          idempotencyKey: `order_${order._id}_restaurant_new_order`,
          type: "RESTAURANT_NEW_ORDER",
          recipient: {
            email: ownerEmail,
            name: ownerName || (restaurant ? restaurant.name : "Restaurant Partner"),
            role: "seller",
          },
          data: {
            orderId: order._id.toString(),
            restaurantName: restaurant ? restaurant.name : (order.restaurantName || "Restaurant"),
            items: (order.items || []).map((item) => ({
              name: item.name,
              price: item.price,
              quantity: item.quauntity,
              total: item.price * item.quauntity,
            })),
            totalAmount: order.totalAmount,
            deliveryAddress: order.deliveryAddress?.fromattedAddress || "",
            customerPhone: order.deliveryAddress?.mobile
              ? String(order.deliveryAddress.mobile)
              : "",
            orderTime: new Date().toLocaleTimeString("en-US", {
              hour: "2-digit",
              minute: "2-digit",
            }),
          },
          timestamp: new Date().toISOString(),
        });
      }

      channel.ack(msg);
    }),
  );
};
