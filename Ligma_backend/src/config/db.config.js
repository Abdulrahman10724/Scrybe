import { createRequire } from "node:module";
import { MongoClient } from "mongodb";

import config from "./env.config.js";
import logger from "../utils/logger.util.js";

let client;
let db;

const require = createRequire(import.meta.url);
const isInstalled = (pkg) => {
  try {
    require.resolve(pkg);
    return true;
  } catch {
    return false;
  }
};

// Wire compression cuts transfer to Atlas for large reads (canvas, tasks).
// zstd/snappy need optional native packages (@mongodb-js/zstd, snappy);
// "auto" uses whichever is installed and otherwise sends uncompressed.
const resolveCompressors = (setting) => {
  if (!setting || setting === "none") return undefined;
  if (setting === "auto") {
    const available = [isInstalled("@mongodb-js/zstd") && "zstd", isInstalled("snappy") && "snappy"].filter(Boolean);
    return available.length ? available : undefined;
  }
  return setting.split(",").map((value) => value.trim()).filter(Boolean);
};

const buildClientOptions = () => {
  const compressors = resolveCompressors(config.MONGODB_COMPRESSORS);
  return {
    maxPoolSize: config.MONGODB_MAX_POOL_SIZE,
    minPoolSize: config.MONGODB_MIN_POOL_SIZE,
    serverSelectionTimeoutMS: config.MONGODB_SERVER_SELECTION_TIMEOUT_MS,
    retryWrites: true,
    ...(compressors ? { compressors } : {}),
  };
};

const connectDB = async () => {
  if (db) {
    return db;
  }

  try {
    client = new MongoClient(config.MONGODB_URI, buildClientOptions());
    await client.connect();
    db = client.db();

    await db.command({ ping: 1 });
    logger.info("🔌 MongoDB connected successfully.");

    return db;
  } catch (error) {
    logger.error(`❌ MongoDB Connection Error: ${error.message}`);
    process.exit(1);
  }
};

const getDb = () => {
  if (!db) {
    throw new Error("Database not initialized. Call connectDB() first.");
  }

  return db;
};

const getCollection = (collectionName) => getDb().collection(collectionName);

const getClient = () => {
  if (!client) {
    throw new Error("Database not initialized. Call connectDB() first.");
  }

  return client;
};

const closeDB = async () => {
  if (!client) {
    return;
  }

  const activeClient = client;
  client = undefined;
  db = undefined;

  await activeClient.close();
  logger.info("🔌 MongoDB connection closed through app termination.");
};

export { connectDB, getDb, getClient, getCollection, closeDB, buildClientOptions };

export default connectDB;
