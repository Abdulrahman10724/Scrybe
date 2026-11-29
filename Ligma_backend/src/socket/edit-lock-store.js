// Soft text-edit locks: "<name> is editing" on a canvas node.
//
// Redis (REDIS_ENABLED): one hash per workspace, editlocks:{ws}, field
// nodeId -> { userId, name, socketId, expiresAt }. Acquire/refresh and
// release are Lua scripts, so two instances can't both grant a lock. A lock
// lives EDIT_LOCK_TTL_MS (30s) after its last heartbeat; the client
// heartbeats while the editor is open, and releases on blur. Without Redis
// the same logic runs in memory (single instance).
//
// Soft: it disables other users' editors and shows who is editing; the
// server-side guarantee against lost updates is the textVersion check on
// PATCH (409 NODE_CONFLICT), not this lock.

import config from "../config/env.config.js";
import { getAppRedis } from "../config/app-redis.js";

const EDIT_LOCK_TTL_MS = 30 * 1000;

// Returns "" when granted (or refreshed), otherwise the current holder JSON.
const LUA_ACQUIRE = `
local current = redis.call('HGET', KEYS[1], ARGV[1])
if current then
  local holder = cjson.decode(current)
  if holder.expiresAt > tonumber(ARGV[3]) and holder.userId ~= ARGV[4] then
    return current
  end
end
redis.call('HSET', KEYS[1], ARGV[1], ARGV[2])
redis.call('PEXPIRE', KEYS[1], 86400000)
return ''`;

const LUA_RELEASE = `
local current = redis.call('HGET', KEYS[1], ARGV[1])
if not current then return 0 end
local holder = cjson.decode(current)
if holder.userId == ARGV[2] and holder.socketId == ARGV[3] then
  redis.call('HDEL', KEYS[1], ARGV[1])
  return 1
end
return 0`;

// Removes every lock of a user (ARGV[1]); optional socket filter (ARGV[2]).
// Returns the released node ids.
const LUA_RELEASE_HOLDER = `
local released = {}
local all = redis.call('HGETALL', KEYS[1])
for i = 1, #all, 2 do
  local holder = cjson.decode(all[i + 1])
  if holder.userId == ARGV[1] and (ARGV[2] == '' or holder.socketId == ARGV[2]) then
    redis.call('HDEL', KEYS[1], all[i])
    table.insert(released, all[i])
  end
end
return released`;

class RedisEditLockStore {
  constructor(redis) {
    this.redis = redis;
    redis.defineCommand("editLockAcquire", { numberOfKeys: 1, lua: LUA_ACQUIRE });
    redis.defineCommand("editLockRelease", { numberOfKeys: 1, lua: LUA_RELEASE });
    redis.defineCommand("editLockReleaseHolder", { numberOfKeys: 1, lua: LUA_RELEASE_HOLDER });
  }

  key(workspaceId) {
    return `editlocks:${workspaceId}`;
  }

  async acquire(workspaceId, nodeId, { userId, name, socketId }) {
    const now = Date.now();
    const holder = { userId, name, socketId, expiresAt: now + EDIT_LOCK_TTL_MS };
    const current = await this.redis.editLockAcquire(this.key(workspaceId), nodeId, JSON.stringify(holder), now, userId);
    return current ? { ok: false, holder: JSON.parse(current) } : { ok: true, holder };
  }

  async release(workspaceId, nodeId, { userId, socketId }) {
    return (await this.redis.editLockRelease(this.key(workspaceId), nodeId, userId, socketId)) === 1;
  }

  async releaseHolder(workspaceId, { userId, socketId = "" }) {
    return this.redis.editLockReleaseHolder(this.key(workspaceId), userId, socketId);
  }

  async list(workspaceId) {
    const all = await this.redis.hgetall(this.key(workspaceId));
    const now = Date.now();
    return Object.entries(all)
      .map(([nodeId, json]) => ({ nodeId, ...JSON.parse(json) }))
      .filter((lock) => lock.expiresAt > now);
  }
}

class MemoryEditLockStore {
  constructor() {
    this.locks = new Map(); // workspaceId -> Map<nodeId, holder>
  }

  async acquire(workspaceId, nodeId, { userId, name, socketId }) {
    if (!this.locks.has(workspaceId)) this.locks.set(workspaceId, new Map());
    const locks = this.locks.get(workspaceId);
    const current = locks.get(nodeId);
    if (current && current.expiresAt > Date.now() && current.userId !== userId) return { ok: false, holder: current };
    const holder = { userId, name, socketId, expiresAt: Date.now() + EDIT_LOCK_TTL_MS };
    locks.set(nodeId, holder);
    return { ok: true, holder };
  }

  async release(workspaceId, nodeId, { userId, socketId }) {
    const current = this.locks.get(workspaceId)?.get(nodeId);
    if (!current || current.userId !== userId || current.socketId !== socketId) return false;
    this.locks.get(workspaceId).delete(nodeId);
    return true;
  }

  async releaseHolder(workspaceId, { userId, socketId = "" }) {
    const locks = this.locks.get(workspaceId);
    if (!locks) return [];
    const released = [];
    for (const [nodeId, holder] of locks) {
      if (holder.userId === userId && (!socketId || holder.socketId === socketId)) {
        locks.delete(nodeId);
        released.push(nodeId);
      }
    }
    return released;
  }

  async list(workspaceId) {
    const now = Date.now();
    return [...(this.locks.get(workspaceId)?.entries() || [])]
      .map(([nodeId, holder]) => ({ nodeId, ...holder }))
      .filter((lock) => lock.expiresAt > now);
  }
}

const createEditLockStore = () =>
  config.REDIS_ENABLED ? new RedisEditLockStore(getAppRedis()) : new MemoryEditLockStore();

export { createEditLockStore, EDIT_LOCK_TTL_MS, RedisEditLockStore, MemoryEditLockStore };
