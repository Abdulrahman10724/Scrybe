// Zone geometry for cursor -> zone mapping. Who is in which zone lives in
// the shared presence store (src/socket/presence-store.js).

import { findZonesByWorkspace, sanitizeZone } from "../models/zone.model.js";

// Zones per workspace, kept until a zone of that workspace is created,
// updated or deleted (invalidateZoneCache, applied on every instance via
// syncAccessChange). Cursor events never query MongoDB once loaded.
const zonesCache = new Map(); // workspaceId -> { zones, loadedAt }
const pendingLoads = new Map(); // workspaceId -> Promise (dedupe concurrent misses)
const zoneGeneration = new Map(); // workspaceId -> invalidation counter
const MAX_CACHE_ENTRIES = 500;

const getCachedZones = async (workspaceId) => {
  const cached = zonesCache.get(workspaceId);
  if (cached) return cached.zones;

  if (!pendingLoads.has(workspaceId)) {
    const startedAt = zoneGeneration.get(workspaceId) || 0;
    const load = findZonesByWorkspace(workspaceId)
      .then((raw) => {
        const zones = raw.map(sanitizeZone);
        // Skip caching if the zones changed while we were reading.
        if ((zoneGeneration.get(workspaceId) || 0) === startedAt) {
          zonesCache.set(workspaceId, { zones, loadedAt: Date.now() });
          if (zonesCache.size > MAX_CACHE_ENTRIES) {
            zonesCache.delete(zonesCache.keys().next().value);
          }
        }
        return zones;
      })
      .finally(() => pendingLoads.delete(workspaceId));
    pendingLoads.set(workspaceId, load);
  }
  return pendingLoads.get(workspaceId);
};

const findZoneAtPoint = async (workspaceId, { x, y }) => {
  if (!workspaceId || typeof x !== "number" || typeof y !== "number") return null;
  const zones = await getCachedZones(workspaceId);
  // Zones are exclusive; last-created wins on overlap (newer zones float on top).
  let hit = null;
  for (const zone of zones) {
    if (x >= zone.x && x <= zone.x + zone.width && y >= zone.y && y <= zone.y + zone.height) {
      hit = zone.id;
    }
  }
  return hit;
};

const invalidateZoneCache = (workspaceId) => {
  zoneGeneration.set(workspaceId, (zoneGeneration.get(workspaceId) || 0) + 1);
  zonesCache.delete(workspaceId);
};

export { zonesCache, invalidateZoneCache, findZoneAtPoint };

export default { findZoneAtPoint, invalidateZoneCache };
