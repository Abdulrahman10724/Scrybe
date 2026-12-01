import logger from "../utils/logger.util.js";

// MongoDB refuses an index whose name exists with different options
// (85 IndexOptionsConflict) or a different key spec (86
// IndexKeySpecsConflict). Databases created by older versions of the app,
// or edited by hand, can hold such an index, e.g. tasks
// { workspaceId: 1, nodeId: 1 } with { sparse: true }. The existing index
// still serves the same queries, so startup keeps it and logs which one
// differs instead of failing to boot.
const CONFLICT_CODES = new Set([85, 86]);
const CONFLICT_NAMES = new Set(["IndexOptionsConflict", "IndexKeySpecsConflict"]);

const isIndexConflict = (error) => CONFLICT_CODES.has(error?.code) || CONFLICT_NAMES.has(error?.codeName);

export const createIndexSafe = async (collection, keys, options = {}) => {
  try {
    return await collection.createIndex(keys, options);
  } catch (error) {
    if (!isIndexConflict(error)) throw error;
    // Unique/TTL indexes enforce rules: make a missing guarantee loud.
    const enforces = Boolean(options.unique || options.expireAfterSeconds !== undefined);
    logger[enforces ? "error" : "warn"]("index exists with different options; keeping the existing one", {
      collection: collection.collectionName,
      keys,
      options,
      message: error.message,
    });
    return null;
  }
};

export default createIndexSafe;
