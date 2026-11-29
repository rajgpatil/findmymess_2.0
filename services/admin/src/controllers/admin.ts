import { ObjectId } from "mongodb";
import TryCatch from "../middlewares/trycatch.js";
import {
  getRestaurantCollection,
  getRiderCollection,
} from "../util/collection.js";
import { logger } from "../logger/index.js";

export const getPendingRestaurant = TryCatch(async (req, res) => {
  const restaurants = await (await getRestaurantCollection())
    .find({ isVerified: false })
    .toArray();

  logger.info({ count: restaurants.length }, "Retrieved pending restaurants for review");

  res.json({
    count: restaurants.length,
    restaurants,
  });
});

export const getPendingRiders = TryCatch(async (req, res) => {
  const riders = await (await getRiderCollection())
    .find({ isVerified: false })
    .toArray();

  logger.info({ count: riders.length }, "Retrieved pending riders for review");

  res.json({
    count: riders.length,
    riders,
  });
});

export const verifyRestaurant = TryCatch(async (req, res) => {
  const { id } = req.params;

  if (typeof id !== "string") {
    logger.warn({ id }, "verifyRestaurant called with non-string id");
    return res.status(400).json({
      message: "invalid restaurant id",
    });
  }

  if (!ObjectId.isValid(id)) {
    logger.warn({ id }, "verifyRestaurant called with invalid ObjectId");
    return res.status(400).json({
      message: "Invalid object id",
    });
  }

  const result = await (
    await getRestaurantCollection()
  ).updateOne(
    { _id: new ObjectId(id) },
    {
      $set: {
        isVerified: true,
        updatedAt: new Date(),
      },
    }
  );

  if (result.matchedCount === 0) {
    logger.warn({ restaurantId: id }, "Restaurant not found for verification");
    return res.status(404).json({
      message: "Restaurant not found",
    });
  }

  logger.info({ restaurantId: id, adminUser: (req as any).user?._id }, "Admin verified restaurant successfully");

  res.json({
    message: "Restaurant verified successfully",
  });
});

export const verifyRider = TryCatch(async (req, res) => {
  const { id } = req.params;

  if (typeof id !== "string") {
    logger.warn({ id }, "verifyRider called with non-string id");
    return res.status(400).json({
      message: "invalid rider id",
    });
  }

  if (!ObjectId.isValid(id)) {
    logger.warn({ id }, "verifyRider called with invalid ObjectId");
    return res.status(400).json({
      message: "Invalid object id",
    });
  }

  const result = await (
    await getRiderCollection()
  ).updateOne(
    { _id: new ObjectId(id) },
    {
      $set: {
        isVerified: true,
        updatedAt: new Date(),
      },
    }
  );

  if (result.matchedCount === 0) {
    logger.warn({ riderId: id }, "Rider not found for verification");
    return res.status(404).json({
      message: "rider not found",
    });
  }

  logger.info({ riderId: id, adminUser: (req as any).user?._id }, "Admin verified rider successfully");

  res.json({
    message: "rider verified successfully",
  });
});
