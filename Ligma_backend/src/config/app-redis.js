import IORedis from "ioredis";

import config from "./env.config.js";
import logger from "../utils/logger.util.js";

// One Redis connection for the app's own keys (AI classification cache,
// node edit locks), prefixed with REDIS_KEY_PREFIX. null when Redis is off.
let client = null;

const getAppRedis = () => {
  if (!config.REDIS_ENABLED) return null;
  if (!client) {
    client = new IORedis(config.REDIS_URL, { keyPrefix: config.REDIS_KEY_PREFIX, maxRetriesPerRequest: 2 });
    client.on("error", (error) => logger.error(`app Redis error: ${error.message}`));
  }
  return client;
};

const closeAppRedis = async () => {
  if (!client) return;
  const current = client;
  client = null;
  await current.quit().catch(() => current.disconnect());
};

export { getAppRedis, closeAppRedis };
