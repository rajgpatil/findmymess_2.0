import mongoose from "mongoose";
import { logger } from "../logger/index.js";
const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI, {
            dbName: "findmymess-2",
        });
        logger.info({ db: "findmymess-2" }, "Connected to MongoDB (restaurant service)");
    }
    catch (error) {
        logger.error({ err: error }, "Failed to connect to MongoDB (restaurant service)");
    }
};
export default connectDB;
