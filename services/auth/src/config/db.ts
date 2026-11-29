import mongoose from "mongoose";
import { logger } from "../logger";

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI as string, {
      dbName: "findmymess-2",
    });

    logger.info({ db: "findmymess-2" }, "Connected to MongoDB (auth service)");
  } catch (error) {
    logger.error({ err: error }, "Failed to connect to MongoDB (auth service)");
  }
};

export default connectDB;
