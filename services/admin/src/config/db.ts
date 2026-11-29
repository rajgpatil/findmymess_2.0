import { MongoClient, Db } from "mongodb";
import { logger } from "../logger/index.js";

let client: MongoClient;
let db: Db;

export const connectDb = async (): Promise<Db> => {
  if (db) return db;

  try {
    client = new MongoClient(process.env.MONGO_URI!);
    await client.connect();

    db = client.db(process.env.DB_NAME);

    logger.info({ db: process.env.DB_NAME }, "Admin service connected to MongoDB");

    return db;
  } catch (err) {
    logger.error({ err }, "Failed to connect to MongoDB (admin service)");
    throw err;
  }
};
