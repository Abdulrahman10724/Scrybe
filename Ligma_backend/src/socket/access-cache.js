import { findNodeAccessInfo } from "../models/canvas-node.model.js";

// In-process cache of node permission info for the realtime relay path
// (canvas:drag/resize/rotate/text/data). The workspace role lives on the
// socket (socket.service.js, filled on workspace:join). Persisting REST
// mutations never use this cache: they always re-check in MongoDB.
//
// Correctness: every change that can affect relay permission (lock/unlock,
// node permissions, node delete, member removal, workspace delete) calls
// invalidate*() on every instance before the REST response returns (see
// syncAccessChange in socket.service.js). The TTL only bounds memory and
// guards against a missed invalidation; it is not what keeps access fresh.

const NODE_TTL_MS = 30 * 1000;
const NODE_CACHE_MAX = 5000;

const nodes = new Map(); // "workspaceId:nodeId" -> { info, expiresAt }

// Bumped by every invalidation. A DB read that started before an
// invalidation must not write its (possibly stale) result into the cache.
let generation = 0;

const stats = { hits: 0, misses: 0, invalidations: 0 };

const keyOf = (workspaceId, nodeId) => `${workspaceId}:${nodeId}`;

const toInfo = (doc) => ({
  type: doc.type,
  locked: Boolean(doc.locked),
  allowedUserIds: Array.isArray(doc.allowedUserIds) ? doc.allowedUserIds.map(String) : [],
  createdById: doc.createdById ? String(doc.createdById) : null,
});

// Returns { type, locked, allowedUserIds, createdById } or null when the
// node does not exist in this workspace. Hits never touch MongoDB.
const getNodeAccessInfo = async (workspaceId, nodeId) => {
  const key = keyOf(workspaceId, nodeId);
  const hit = nodes.get(key);
  if (hit && hit.expiresAt > Date.now()) {
    // LRU: move to the end.
    nodes.delete(key);
    nodes.set(key, hit);
    stats.hits += 1;
    return hit.info;
  }

  stats.misses += 1;
  const startedAt = generation;
  const doc = await findNodeAccessInfo(nodeId);
  if (!doc || String(doc.workspaceId) !== workspaceId) {
    // Not cached: a node created right after this miss must work at once.
    return null;
  }

  const info = toInfo(doc);
  if (startedAt === generation) {
    nodes.set(key, { info, expiresAt: Date.now() + NODE_TTL_MS });
    while (nodes.size > NODE_CACHE_MAX) {
      nodes.delete(nodes.keys().next().value);
    }
  }
  return info;
};

const invalidateNode = (workspaceId, nodeId) => {
  generation += 1;
  stats.invalidations += 1;
  nodes.delete(keyOf(workspaceId, nodeId));
};

const invalidateWorkspaceNodes = (workspaceId) => {
  generation += 1;
  stats.invalidations += 1;
  const prefix = `${workspaceId}:`;
  for (const key of nodes.keys()) {
    if (key.startsWith(prefix)) nodes.delete(key);
  }
};

const clearAccessCache = () => {
  generation += 1;
  nodes.clear();
};

const getAccessCacheStats = () => ({ ...stats, size: nodes.size });

export {
  NODE_TTL_MS,
  NODE_CACHE_MAX,
  getNodeAccessInfo,
  invalidateNode,
  invalidateWorkspaceNodes,
  clearAccessCache,
  getAccessCacheStats,
};
