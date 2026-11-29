import crypto from "crypto";

import { getAppRedis } from "../config/app-redis.js";
import logger from "../utils/logger.util.js";

// Classification results keyed by sha256 of the normalized title, so the
// same text is never sent to OpenRouter twice (7 days). Redis when enabled,
// otherwise a bounded in-process map.
const TTL_SECONDS = 7 * 24 * 60 * 60;
const MEMORY_MAX = 2000;
const memory = new Map();

const normalizeTitle = (title) => String(title || "").trim().toLowerCase().replace(/\s+/g, " ");
const cacheKey = (title) => `ai:cls:${crypto.createHash("sha256").update(normalizeTitle(title)).digest("hex")}`;

const getCachedClassification = async (title) => {
  const key = cacheKey(title);
  const redis = getAppRedis();
  try {
    if (redis) return await redis.get(key);
  } catch (error) {
    logger.warn("AI cache read failed", { message: error?.message });
    return null;
  }
  const hit = memory.get(key);
  if (!hit || hit.expiresAt < Date.now()) return null;
  return hit.value;
};

const setCachedClassification = async (title, category) => {
  if (!category) return;
  const key = cacheKey(title);
  const redis = getAppRedis();
  try {
    if (redis) {
      await redis.set(key, category, "EX", TTL_SECONDS);
      return;
    }
  } catch (error) {
    logger.warn("AI cache write failed", { message: error?.message });
    return;
  }
  memory.set(key, { value: category, expiresAt: Date.now() + TTL_SECONDS * 1000 });
  if (memory.size > MEMORY_MAX) memory.delete(memory.keys().next().value);
};

export { getCachedClassification, setCachedClassification, normalizeTitle, cacheKey };
