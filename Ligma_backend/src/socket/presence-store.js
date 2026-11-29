// Shared realtime state: workspace presence, zone presence and typing.
//
// RedisPresenceStore (REDIS_ENABLED): state lives in Redis so every backend
// instance sees the same users, and a crashed instance's users disappear
// on their own:
//   presence:{ws}:sockets  ZSET  member "userId|socketId", score = expiry (ms)
//   presence:{ws}:users    HASH  userId -> user info JSON
//   zones:{ws}             HASH  userId -> { zoneId, user info } JSON
//   typing:{ws}:{ch}:{uid} STRING (TTL 6s)    typing:user:{uid} SET "ws|ch"
// Each instance refreshes the expiry of its own sockets every
// PRESENCE_TTL_MS / 3 (heartbeat). Multi-step updates run as Lua scripts,
// so two instances can't interleave (e.g. both deciding "last socket").
//
// MemoryPresenceStore: the same interface in process memory, for a single
// instance without Redis (local dev, most tests).

import IORedis from "ioredis";

import config from "../config/env.config.js";
import logger from "../utils/logger.util.js";

const TYPING_TTL_SECONDS = 6;
const KEY_TTL_SECONDS = 24 * 60 * 60; // safety net for abandoned workspaces

const userInfo = (user) => ({
  userId: user.id,
  name: user.name,
  email: user.email,
  avatarUrl: user.avatarUrl || null,
  online: true,
  lastSeenAt: new Date().toISOString(),
});

const zoneUserInfo = (user) => ({
  userId: user.id,
  name: user.name,
  avatarUrl: user.avatarUrl || null,
  lastSeenAt: new Date().toISOString(),
});

const groupZones = (entries, liveUserIds) => {
  const result = {};
  for (const entry of entries) {
    if (!entry?.zoneId || (liveUserIds && !liveUserIds.has(entry.user.userId))) continue;
    (result[entry.zoneId] ||= []).push(entry.user);
  }
  return result;
};

// ── Redis ─────────────────────────────────────────────────────────────────

const LUA_LEAVE = `
redis.call('ZREM', KEYS[1], ARGV[1])
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', ARGV[3])
local prefix = ARGV[2] .. '|'
for _, m in ipairs(redis.call('ZRANGE', KEYS[1], 0, -1)) do
  if string.sub(m, 1, #prefix) == prefix then return 0 end
end
redis.call('HDEL', KEYS[2], ARGV[2])
redis.call('HDEL', KEYS[3], ARGV[2])
return 1`;

const LUA_LIST = `
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', ARGV[1])
local live = {}
for _, m in ipairs(redis.call('ZRANGE', KEYS[1], 0, -1)) do
  local uid = string.match(m, '^([^|]+)|')
  if uid then live[uid] = true end
end
local out = {}
local all = redis.call('HGETALL', KEYS[2])
for i = 1, #all, 2 do
  if live[all[i]] then
    table.insert(out, all[i + 1])
  else
    redis.call('HDEL', KEYS[2], all[i])
    redis.call('HDEL', KEYS[3], all[i])
  end
end
return out`;

const LUA_REMOVE_USER = `
local prefix = ARGV[1] .. '|'
for _, m in ipairs(redis.call('ZRANGE', KEYS[1], 0, -1)) do
  if string.sub(m, 1, #prefix) == prefix then redis.call('ZREM', KEYS[1], m) end
end
redis.call('HDEL', KEYS[2], ARGV[1])
redis.call('HDEL', KEYS[3], ARGV[1])
return 1`;

// Returns 1 when the user's zone changed (and was written), 0 otherwise.
const LUA_SET_ZONE = `
local current = redis.call('HGET', KEYS[1], ARGV[1])
local currentZone = false
if current then currentZone = cjson.decode(current).zoneId end
local nextZone = ARGV[2]
if nextZone == '' then nextZone = false end
if currentZone == nextZone then return 0 end
if nextZone then
  redis.call('HSET', KEYS[1], ARGV[1], ARGV[3])
  redis.call('EXPIRE', KEYS[1], ARGV[4])
else
  redis.call('HDEL', KEYS[1], ARGV[1])
end
return 1`;

class RedisPresenceStore {
  constructor({ url, prefix, ttlMs }) {
    this.ttlMs = ttlMs;
    this.redis = new IORedis(url, { keyPrefix: prefix, maxRetriesPerRequest: 3 });
    this.redis.on("error", (error) => logger.error(`presence Redis error: ${error.message}`));
    this.redis.defineCommand("presenceLeave", { numberOfKeys: 3, lua: LUA_LEAVE });
    this.redis.defineCommand("presenceList", { numberOfKeys: 3, lua: LUA_LIST });
    this.redis.defineCommand("presenceRemoveUser", { numberOfKeys: 3, lua: LUA_REMOVE_USER });
    this.redis.defineCommand("presenceSetZone", { numberOfKeys: 1, lua: LUA_SET_ZONE });
  }

  keys(workspaceId) {
    return [`presence:${workspaceId}:sockets`, `presence:${workspaceId}:users`, `zones:${workspaceId}`];
  }

  async join(workspaceId, user, socketId) {
    const [sockets, users] = this.keys(workspaceId);
    await this.redis
      .multi()
      .zadd(sockets, Date.now() + this.ttlMs, `${user.id}|${socketId}`)
      .hset(users, user.id, JSON.stringify(userInfo(user)))
      .expire(sockets, KEY_TTL_SECONDS)
      .expire(users, KEY_TTL_SECONDS)
      .exec();
  }

  // Resolves true when this was the user's last socket in the workspace.
  async leave(workspaceId, userId, socketId) {
    return (await this.redis.presenceLeave(...this.keys(workspaceId), `${userId}|${socketId}`, userId, Date.now())) === 1;
  }

  async removeUser(workspaceId, userId) {
    await this.redis.presenceRemoveUser(...this.keys(workspaceId), userId);
  }

  async clearWorkspace(workspaceId) {
    await this.redis.del(...this.keys(workspaceId));
  }

  async list(workspaceId) {
    const rows = await this.redis.presenceList(...this.keys(workspaceId), Date.now());
    return rows.map((row) => JSON.parse(row));
  }

  // Refreshes the expiry of this instance's sockets. entries: [{ workspaceId, userId, socketId }]
  async heartbeat(entries) {
    if (!entries.length) return;
    const expiresAt = Date.now() + this.ttlMs;
    const pipeline = this.redis.pipeline();
    for (const { workspaceId, userId, socketId } of entries) {
      pipeline.zadd(this.keys(workspaceId)[0], "XX", expiresAt, `${userId}|${socketId}`);
    }
    await pipeline.exec();
  }

  async setZone(workspaceId, user, zoneId) {
    const entry = { zoneId, user: zoneUserInfo(user) };
    const changed = await this.redis.presenceSetZone(this.keys(workspaceId)[2], user.id, zoneId || "", JSON.stringify(entry), KEY_TTL_SECONDS);
    return changed === 1;
  }

  async zoneSnapshot(workspaceId) {
    const [, users, zones] = this.keys(workspaceId);
    const [liveIds, rows] = await Promise.all([this.redis.hkeys(users), this.redis.hvals(zones)]);
    return groupZones(rows.map((row) => JSON.parse(row)), new Set(liveIds));
  }

  async removeUserZone(workspaceId, userId) {
    await this.redis.hdel(this.keys(workspaceId)[2], userId);
  }

  async typingStart(workspaceId, channelId, userId) {
    await this.redis
      .multi()
      .set(`typing:${workspaceId}:${channelId}:${userId}`, "1", "EX", TYPING_TTL_SECONDS)
      .sadd(`typing:user:${userId}`, `${workspaceId}|${channelId}`)
      .expire(`typing:user:${userId}`, TYPING_TTL_SECONDS)
      .exec();
  }

  async typingStop(workspaceId, channelId, userId) {
    await this.redis
      .multi()
      .del(`typing:${workspaceId}:${channelId}:${userId}`)
      .srem(`typing:user:${userId}`, `${workspaceId}|${channelId}`)
      .exec();
  }

  // Removes and returns the user's live typing entries ([{ workspaceId, channelId }]),
  // optionally limited to one workspace.
  async takeTyping(userId, workspaceId = null) {
    const members = await this.redis.smembers(`typing:user:${userId}`);
    const entries = members
      .map((member) => {
        const [ws, channelId] = member.split("|");
        return { workspaceId: ws, channelId };
      })
      .filter((entry) => !workspaceId || entry.workspaceId === workspaceId);
    if (!entries.length) return [];
    const pipeline = this.redis.pipeline();
    for (const entry of entries) {
      pipeline.del(`typing:${entry.workspaceId}:${entry.channelId}:${userId}`);
      pipeline.srem(`typing:user:${userId}`, `${entry.workspaceId}|${entry.channelId}`);
    }
    const results = await pipeline.exec();
    // Only entries whose key still existed were actually typing.
    return entries.filter((_, i) => results[i * 2]?.[1] === 1);
  }

  async close() {
    await this.redis.quit().catch(() => this.redis.disconnect());
  }
}

// ── Memory ────────────────────────────────────────────────────────────────

class MemoryPresenceStore {
  constructor() {
    this.presence = new Map(); // ws -> Map<userId, { info, sockets: Set }>
    this.zones = new Map(); // ws -> Map<userId, { zoneId, user }>
    this.typing = new Map(); // userId -> Map<"ws|ch", expiresAt>
  }

  async join(workspaceId, user, socketId) {
    if (!this.presence.has(workspaceId)) this.presence.set(workspaceId, new Map());
    const users = this.presence.get(workspaceId);
    const sockets = users.get(user.id)?.sockets || new Set();
    sockets.add(socketId);
    users.set(user.id, { info: userInfo(user), sockets });
  }

  async leave(workspaceId, userId, socketId) {
    const users = this.presence.get(workspaceId);
    const entry = users?.get(userId);
    if (entry) {
      entry.sockets.delete(socketId);
      if (entry.sockets.size > 0) return false;
      users.delete(userId);
    }
    this.zones.get(workspaceId)?.delete(userId);
    if (users && users.size === 0) this.presence.delete(workspaceId);
    return true;
  }

  async removeUser(workspaceId, userId) {
    this.presence.get(workspaceId)?.delete(userId);
    this.zones.get(workspaceId)?.delete(userId);
  }

  async clearWorkspace(workspaceId) {
    this.presence.delete(workspaceId);
    this.zones.delete(workspaceId);
  }

  async list(workspaceId) {
    return [...(this.presence.get(workspaceId)?.values() || [])].map((entry) => entry.info);
  }

  async heartbeat() {}

  async setZone(workspaceId, user, zoneId) {
    if (!this.zones.has(workspaceId)) this.zones.set(workspaceId, new Map());
    const zones = this.zones.get(workspaceId);
    const current = zones.get(user.id)?.zoneId || null;
    if (current === (zoneId || null)) return false;
    if (zoneId) zones.set(user.id, { zoneId, user: zoneUserInfo(user) });
    else zones.delete(user.id);
    return true;
  }

  async zoneSnapshot(workspaceId) {
    const live = new Set(this.presence.get(workspaceId)?.keys() || []);
    return groupZones([...(this.zones.get(workspaceId)?.values() || [])], live);
  }

  async removeUserZone(workspaceId, userId) {
    this.zones.get(workspaceId)?.delete(userId);
  }

  async typingStart(workspaceId, channelId, userId) {
    if (!this.typing.has(userId)) this.typing.set(userId, new Map());
    this.typing.get(userId).set(`${workspaceId}|${channelId}`, Date.now() + TYPING_TTL_SECONDS * 1000);
  }

  async typingStop(workspaceId, channelId, userId) {
    this.typing.get(userId)?.delete(`${workspaceId}|${channelId}`);
  }

  async takeTyping(userId, workspaceId = null) {
    const entries = this.typing.get(userId);
    if (!entries) return [];
    const now = Date.now();
    const taken = [];
    for (const [key, expiresAt] of entries) {
      const [ws, channelId] = key.split("|");
      if (workspaceId && ws !== workspaceId) continue;
      entries.delete(key);
      if (expiresAt > now) taken.push({ workspaceId: ws, channelId });
    }
    return taken;
  }

  async close() {}
}

const createPresenceStore = () =>
  config.REDIS_ENABLED
    ? new RedisPresenceStore({ url: config.REDIS_URL, prefix: config.REDIS_KEY_PREFIX, ttlMs: config.PRESENCE_TTL_MS })
    : new MemoryPresenceStore();

export { createPresenceStore, RedisPresenceStore, MemoryPresenceStore, TYPING_TTL_SECONDS };
