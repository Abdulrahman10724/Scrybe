import { createAdapter } from "@socket.io/redis-adapter";
import IORedis from "ioredis";
import { Server } from "socket.io";
import config from "../config/env.config.js";
import { sanitizeUser } from "../models/user.model.js";
import { resolveUserFromToken } from "../middleware/auth.middleware.js";
import { assertWorkspaceAccess, canMutateNode, getWorkspaceRole } from "../services/member.service.js";
import { getNodeAccessInfo, invalidateNode, invalidateWorkspaceNodes } from "./access-cache.js";
import logger from "../utils/logger.util.js";
import { createSocketRateLimiter } from "./rate-limiter.js";
import { nodeDataPatchSchemaFor, nodeDataRelaySchemaFor, socketSchemas } from "../validation/node-data.schema.js";
import { ObjectId } from "mongodb";
import { getCollection } from "../config/db.config.js";
import { registerChatHandlers, clearTypingForUser } from "./zonesChat.socket.js";
import { findZoneAtPoint, invalidateZoneCache } from "../services/zone-presence.service.js";
import { createPresenceStore } from "./presence-store.js";
import { createEditLockStore } from "./edit-lock-store.js";
import safeOn from "./safe-on.js";

let io;
let adapterClients = [];
let store;
let editLocks;
let heartbeatTimer;

// Local to this instance: which workspaces each socket joined, its role per
// workspace and its last known zone. Shared state (who is online, zone
// presence, typing) lives in the presence store.
const socketMetaById = new Map();

const workspaceRoom = (workspaceId) => `workspace:${workspaceId}`;

// Relay guard. Room membership is the source of truth for "may broadcast
// to this workspace": it is set only after an access check on join and is
// revoked (on every instance) when the member is removed or the workspace
// is deleted.
const isInWorkspaceRoom = (socket, workspaceId) =>
  typeof workspaceId === "string" && socket.rooms.has(workspaceRoom(workspaceId));
const userRoom = (userId) => `user:${userId}`;
const channelRoomPrefix = (workspaceId) => `workspace:${workspaceId}:channel:`;

// Inter-node message (via the Redis adapter's serverSideEmit) so every
// backend instance drops its own in-memory state for a workspace.
const LOCAL_CLEANUP_EVENT = "scrybe:workspace-local-cleanup";
// Inter-node message: invalidate the relay access cache on every instance.
const ACCESS_EVENT = "scrybe:access-change";
// How long a REST mutation waits for the other instances to confirm.
const CROSS_INSTANCE_ACK_MS = 3000;

// ── Presence (shared store) ───────────────────────────────────────────────
// Payload shapes are unchanged from the in-memory version:
//   workspace:presence { workspaceId, users: [{ userId, name, email, avatarUrl, online, lastSeenAt }] }
//   zone:presence      { workspaceId, presence: { [zoneId]: [{ userId, name, avatarUrl, lastSeenAt }] } }

const lastPresenceSignature = new Map(); // workspaceId -> "id,id,..." last broadcast

const emitWorkspacePresence = async (workspaceId) => {
  if (!io) return;
  const users = await store.list(workspaceId);
  lastPresenceSignature.set(workspaceId, users.map((u) => u.userId).sort().join(","));
  io.to(workspaceRoom(workspaceId)).emit("workspace:presence", { workspaceId, users });
};

const emitZonePresence = async (workspaceId) => {
  if (!io) return;
  const presence = await store.zoneSnapshot(workspaceId);
  io.to(workspaceRoom(workspaceId)).emit("zone:presence", { workspaceId, presence });
};

// One socket leaves a workspace. Presence (and zone presence) only drop
// the user when it was their last socket there, on any instance.
const leaveWorkspaceForSocket = async (socket, workspaceId) => {
  const lastSocket = await store.leave(workspaceId, socket.user.id, socket.id);
  await emitWorkspacePresence(workspaceId);
  if (lastSocket) await emitZonePresence(workspaceId);
};

// Heartbeat: refresh this instance's sockets in the store (a crashed
// instance's sockets stop being refreshed and expire after
// PRESENCE_TTL_MS), then re-broadcast presence where it changed, which is
// how other users learn that a crashed instance's users left.
const presenceHeartbeat = async () => {
  try {
    const entries = [];
    const workspaces = new Set();
    for (const [socketId, meta] of socketMetaById.entries()) {
      for (const workspaceId of meta.joinedWorkspaces) {
        entries.push({ workspaceId, userId: meta.user.id, socketId });
        workspaces.add(workspaceId);
      }
    }
    await store.heartbeat(entries);
    for (const workspaceId of workspaces) {
      const users = await store.list(workspaceId);
      const signature = users.map((u) => u.userId).sort().join(",");
      if (signature !== lastPresenceSignature.get(workspaceId)) {
        lastPresenceSignature.set(workspaceId, signature);
        io.to(workspaceRoom(workspaceId)).emit("workspace:presence", { workspaceId, users });
        await emitZonePresence(workspaceId);
      }
    }
  } catch (error) {
    logger.warn("presence heartbeat failed", { message: error?.message });
  }
};

// Sends an inter-node message and waits until every other instance has
// applied it, so the REST response that triggered it is only sent once no
// instance can relay with the old permissions.
const emitToOtherInstances = async (event, payload) => {
  if (!config.REDIS_ENABLED || !io) return;
  try {
    // Resolves once every other instance acked (timeout: the adapter's
    // requestsTimeout, CROSS_INSTANCE_ACK_MS).
    await io.serverSideEmitWithAck(event, payload);
  } catch (error) {
    // An instance that does not answer is either down (no sockets to
    // protect) or partitioned; its cache entries expire within the TTL.
    logger.warn("cross-instance ack missing", { event, message: error?.message });
  }
};

const socketsOfUser = (userId) =>
  [...socketMetaById.entries()].filter(([, meta]) => meta.user.id === userId);

// Applies an access change to this instance's caches.
//   { type: "role", workspaceId, userId, role }  role changed
//   { type: "node", workspaceId, nodeId }        lock/unlock/permissions/delete
//   { type: "workspace", workspaceId }           all nodes of a workspace
//   { type: "zones", workspaceId }               zones created/updated/deleted
const applyAccessChange = (change) => {
  if (!change?.workspaceId) return;
  if (change.type === "role") {
    for (const [, meta] of socketsOfUser(change.userId)) {
      if (meta.roles.has(change.workspaceId)) meta.roles.set(change.workspaceId, change.role);
    }
  } else if (change.type === "node") {
    invalidateNode(change.workspaceId, change.nodeId);
  } else if (change.type === "workspace") {
    invalidateWorkspaceNodes(change.workspaceId);
  } else if (change.type === "zones") {
    invalidateZoneCache(change.workspaceId);
  }
};

const syncAccessChange = async (change) => {
  applyAccessChange(change);
  await emitToOtherInstances(ACCESS_EVENT, change);
};

// Makes this instance's sockets leave a workspace (and its channel rooms)
// and forgets local state. Shared state is dropped once, by the instance
// that initiated the change (dropShared).
const cleanupLocalWorkspaceState = ({ workspaceId, userId = null }) => {
  if (!io || !workspaceId) return;

  for (const [socketId, meta] of socketMetaById.entries()) {
    if (!meta.joinedWorkspaces.has(workspaceId)) continue;
    if (userId && meta.user.id !== userId) continue;

    meta.joinedWorkspaces.delete(workspaceId);
    meta.roles.delete(workspaceId);
    meta.zones.delete(workspaceId);
    const socket = io.sockets.sockets.get(socketId);
    if (!socket) continue;

    socket.leave(workspaceRoom(workspaceId));
    for (const room of socket.rooms) {
      if (room.startsWith(channelRoomPrefix(workspaceId))) socket.leave(room);
    }
  }

  // Removal pulls the user from nodes' allowedUserIds; deletion removes them.
  invalidateWorkspaceNodes(workspaceId);
  if (!userId) {
    invalidateZoneCache(workspaceId);
    lastPresenceSignature.delete(workspaceId);
  }
};

// Releases a user's (or one socket's) edit locks in a workspace and tells
// the room.
const releaseEditLocks = async (workspaceId, holder) => {
  const released = await editLocks.releaseHolder(workspaceId, holder);
  for (const nodeId of released) {
    io?.to(workspaceRoom(workspaceId)).emit("canvas:editing-stopped", { workspaceId, nodeId, userId: holder.userId });
  }
};

const broadcastWorkspaceCleanup = async (payload) => {
  cleanupLocalWorkspaceState(payload);
  await emitToOtherInstances(LOCAL_CLEANUP_EVENT, payload);

  // Shared state, once (every instance's sockets have left by now).
  const { workspaceId, userId } = payload;
  if (userId) {
    await releaseEditLocks(workspaceId, { userId });
    await store.removeUser(workspaceId, userId);
    await clearTypingForUser(store, userId, workspaceId);
    await emitWorkspacePresence(workspaceId);
    await emitZonePresence(workspaceId);
  } else {
    await store.clearWorkspace(workspaceId);
  }
};

// Called after a member is removed: their sockets leave the workspace room
// and every channel room (socketsLeave works across instances through the
// Redis adapter), their presence/zone/typing state is dropped, and they are
// told so the client can navigate away.
const revokeWorkspaceAccess = async (workspaceId, userId) => {
  if (!io || !workspaceId || !userId) return;

  let channelRooms = [];
  try {
    const channels = await getCollection("channels")
      .find({ workspaceId: new ObjectId(workspaceId) })
      .project({ _id: 1 })
      .toArray();
    channelRooms = channels.map((channel) => `${channelRoomPrefix(workspaceId)}${channel._id.toString()}`);
  } catch (error) {
    logger.warn("revokeWorkspaceAccess: could not list channels", { message: error?.message });
  }

  io.in(userRoom(userId)).socketsLeave([workspaceRoom(workspaceId), ...channelRooms]);
  await broadcastWorkspaceCleanup({ workspaceId, userId });
  io.to(userRoom(userId)).emit("workspace:access-revoked", { workspaceId });
};

const notifyRoleChanged = async (workspaceId, userId, role) => {
  if (!io || !workspaceId || !userId) return;
  // Every instance applies the new role to that user's sockets before the
  // REST call returns: a demoted Viewer cannot relay a single edit after.
  await syncAccessChange({ type: "role", workspaceId, userId, role });
  io.to(userRoom(userId)).emit("workspace:role-changed", { workspaceId, role });
};

// Called after a workspace and all of its data are deleted.
const notifyWorkspaceDeleted = async (workspaceId, memberUserIds = [], actorId = null) => {
  if (!io || !workspaceId) return;

  const payload = { workspaceId, actorId };
  const rooms = [workspaceRoom(workspaceId), ...memberUserIds.map(userRoom)];
  io.to(rooms).emit("workspace:deleted", payload);

  // Cross-instance with the Redis adapter.
  io.in(workspaceRoom(workspaceId)).socketsLeave(workspaceRoom(workspaceId));
  await broadcastWorkspaceCleanup({ workspaceId, userId: null });
};

// Relay permission from the caches only: room membership, the socket's
// cached role and the cached node permission info. Returns the node info
// (its type validates data patches) or null to drop the event.
const relayNodeAccess = async (socket, workspaceId, nodeId) => {
  if (!isInWorkspaceRoom(socket, workspaceId)) return null;
  const role = socketMetaById.get(socket.id)?.roles.get(workspaceId);
  if (!role) return null;
  const node = await getNodeAccessInfo(workspaceId, nodeId);
  if (!node || !canMutateNode(node, role, socket.user.id)) return null;
  return node;
};

const canEditWorkspace = (socket, workspaceId) => {
  const role = socketMetaById.get(socket.id)?.roles.get(workspaceId);
  return isInWorkspaceRoom(socket, workspaceId) && Boolean(role) && role !== "Viewer";
};

const initSocket = (server) => {
  store = createPresenceStore();
  editLocks = createEditLockStore();
  io = new Server(server, {
    cors: {
      origin: config.SOCKET_CORS_ORIGIN || config.CLIENT_URL,
      methods: ["GET", "POST"],
      credentials: true,
    },
    pingTimeout: 60000,
    // Compression stays off: realtime payloads are tiny (cursor/drag are
    // ~100 bytes), so deflate saves little but costs CPU and a zlib context
    // (~300KB) per connection, which would cap sockets per instance.
    perMessageDeflate: false,
  });
  // Redis adapter: without this, presence/cursor/typing/zone events only
  // reach clients connected to the SAME backend instance. Required for any
  // horizontal scaling (multiple containers/replicas behind a load balancer).
  if (config.REDIS_ENABLED) {
    const pubClient = new IORedis(config.REDIS_URL);
    const subClient = pubClient.duplicate();
    pubClient.on("error", (err) => logger.error(`Socket.IO Redis pub error: ${err.message}`));
    subClient.on("error", (err) => logger.error(`Socket.IO Redis sub error: ${err.message}`));
    io.adapter(createAdapter(pubClient, subClient, { requestsTimeout: CROSS_INSTANCE_ACK_MS }));
    adapterClients = [pubClient, subClient];
  }

  io.use(async (socket, next) => {
    try {
      const { user } = await resolveUserFromToken(socket.handshake.auth?.token);

      if (!user.emailVerified) {
        return next(new Error("EMAIL_NOT_VERIFIED"));
      }

      socket.user = sanitizeUser(user);
      return next();
    } catch {
      return next(new Error("Unauthorized"));
    }
  });

  // Inter-node messages; the last argument is the ack callback when the
  // sender used serverSideEmitWithAck.
  heartbeatTimer = setInterval(presenceHeartbeat, Math.max(1000, Math.floor(config.PRESENCE_TTL_MS / 3)));
  heartbeatTimer.unref();

  io.on(LOCAL_CLEANUP_EVENT, (payload, ack) => {
    cleanupLocalWorkspaceState(payload || {});
    if (typeof ack === "function") ack(true);
  });
  io.on(ACCESS_EVENT, (change, ack) => {
    applyAccessChange(change);
    if (typeof ack === "function") ack(true);
  });

  io.on("connection", async (socket) => {
    socketMetaById.set(socket.id, {
      user: socket.user,
      joinedWorkspaces: new Set(),
      // workspaceId -> role, read once on join and kept current by
      // syncAccessChange; the relay hot path never queries MongoDB for it.
      roles: new Map(),
      // workspaceId -> last zone this socket reported (skip unchanged).
      zones: new Map(),
      // "workspaceId|nodeId" edit locks held by this socket.
      editLocks: new Set(),
    });

    // Token-bucket limits for high-frequency events (drop excess silently,
    // disconnect sustained floods).
    socket.use(
      createSocketRateLimiter(socket, {
        onAbuse: (abusive, eventName) =>
          logger.warn("socket disconnected for flooding", { userId: abusive.user?.id, eventName }),
      }),
    );

    // Per-user room so the server can reach every tab/device of a user
    // (access revoked, role changed, workspace deleted).
    socket.join(userRoom(socket.user.id));

    logger.debug(`🔌 Socket connected: ${socket.id}`);

    safeOn(socket, "workspace:join", async ({ workspaceId } = {}, ack) => {
      try {
        if (typeof workspaceId !== "string" || !workspaceId) {
          throw new Error("Workspace ID is required");
        }

        await assertWorkspaceAccess(workspaceId, socket.user.id);
        const role = await getWorkspaceRole(workspaceId, socket.user.id);
        socket.join(workspaceRoom(workspaceId));

        const meta = socketMetaById.get(socket.id);
        meta?.joinedWorkspaces.add(workspaceId);
        meta?.roles.set(workspaceId, role);

        await store.join(workspaceId, socket.user, socket.id);
        await emitWorkspacePresence(workspaceId);
        // Who is editing which node right now (for the joining client).
        socket.emit("canvas:editing-state", {
          workspaceId,
          locks: (await editLocks.list(workspaceId)).map(({ nodeId, userId, name, expiresAt }) => ({ nodeId, userId, name, expiresAt })),
        });

        ack?.({ success: true });
      } catch (error) {
        ack?.({ success: false, message: error.message || "Unable to join workspace" });
      }
    });

    safeOn(socket, "workspace:leave", async ({ workspaceId } = {}, ack) => {
      if (typeof workspaceId !== "string" || !workspaceId) {
        ack?.({ success: false, message: "Workspace ID is required" });
        return;
      }

      const meta = socketMetaById.get(socket.id);
      meta?.joinedWorkspaces.delete(workspaceId);
      meta?.roles.delete(workspaceId);
      meta?.zones.delete(workspaceId);

      await leaveWorkspaceForSocket(socket, workspaceId);

      socket.leave(workspaceRoom(workspaceId));
      ack?.({ success: true });
    });

    // Every relay below: rate limited (socket.use above), payload validated
    // with the shared schemas (invalid -> dropped, never broadcast), sender
    // must be in the workspace room, and canvas events check the cached
    // role + node permission (relayNodeAccess). No MongoDB query once warm.
    safeOn(socket, "workspace:cursor", async (payload = {}) => {
      const parsed = socketSchemas.cursor.safeParse(payload);
      if (!parsed.success) return;
      const { workspaceId, x, y } = parsed.data;
      if (!isInWorkspaceRoom(socket, workspaceId)) return;

      // volatile: a dropped cursor frame is replaced by the next one.
      socket.volatile.to(workspaceRoom(workspaceId)).emit("workspace:cursor", {
        workspaceId,
        userId: socket.user.id,
        name: socket.user.name,
        avatarUrl: socket.user.avatarUrl || null,
        x,
        y,
      });

      // Zone presence: only when this socket's zone actually changes.
      try {
        const zoneId = await findZoneAtPoint(workspaceId, { x, y });
        const zones = socketMetaById.get(socket.id)?.zones;
        if (!zones || zones.get(workspaceId) === zoneId) return;
        zones.set(workspaceId, zoneId);
        if (await store.setZone(workspaceId, socket.user, zoneId)) {
          await emitZonePresence(workspaceId);
        }
      } catch {
        // best-effort: presence works even if zones are not loaded yet
      }
    });

    safeOn(socket, "canvas:drag", async (payload = {}) => {
      try {
        const parsed = socketSchemas.drag.safeParse(payload);
        if (!parsed.success) return;
        const { workspaceId, nodeId, x, y } = parsed.data;
        if (!isInWorkspaceRoom(socket, workspaceId)) return;

        if (!(await relayNodeAccess(socket, workspaceId, nodeId))) return;

        // volatile: intermediate drag frames are droppable; the final
        // position is persisted over REST and broadcast as node-updated.
        socket.volatile.to(workspaceRoom(workspaceId)).emit("canvas:drag", {
          workspaceId,
          nodeId,
          x,
          y,
          actorId: socket.user.id,
        });
      } catch {
        // silently ignore unauthorized updates
      }
    });

    safeOn(socket, "canvas:resize", async (payload = {}) => {
      try {
        const { workspaceId, nodeId, x, y, data } = payload || {};
        const position = socketSchemas.drag.safeParse({ workspaceId, nodeId, x, y });
        if (!position.success || typeof data !== "object" || data === null) return;
        if (!isInWorkspaceRoom(socket, workspaceId)) return;

        const node = await relayNodeAccess(socket, workspaceId, nodeId);
        if (!node) return;
        // The client sends the node's whole data; legacy keys are dropped
        // from the relay instead of blocking it.
        const parsedData = nodeDataRelaySchemaFor(node.type).safeParse(data);
        if (!parsedData.success) return;

        socket.to(workspaceRoom(workspaceId)).emit("canvas:resize", {
          workspaceId,
          nodeId,
          x: position.data.x,
          y: position.data.y,
          data: parsedData.data,
          actorId: socket.user.id,
        });
      } catch {
        // silently ignore unauthorized updates
      }
    });

    safeOn(socket, "canvas:data", async ({ workspaceId, nodeId, patch } = {}) => {
      try {
        if (typeof workspaceId !== "string" || typeof nodeId !== "string" || typeof patch !== "object" || patch === null) {
          return;
        }
        if (!isInWorkspaceRoom(socket, workspaceId)) return;

        const node = await relayNodeAccess(socket, workspaceId, nodeId);
        if (!node) return;
        const parsedPatch = nodeDataPatchSchemaFor(node.type).safeParse(patch);
        if (!parsedPatch.success) return;

        socket.to(workspaceRoom(workspaceId)).emit("canvas:data", {
          workspaceId,
          nodeId,
          patch: parsedPatch.data,
          actorId: socket.user.id,
        });
      } catch {
        // silently ignore unauthorized updates
      }
    });

    safeOn(socket, "canvas:text", async (payload = {}) => {
      try {
        const parsed = socketSchemas.text.safeParse(payload);
        if (!parsed.success) return;
        const { workspaceId, nodeId, value } = parsed.data;
        if (!isInWorkspaceRoom(socket, workspaceId)) return;

        if (!(await relayNodeAccess(socket, workspaceId, nodeId))) return;

        socket.to(workspaceRoom(workspaceId)).emit("canvas:text", {
          workspaceId,
          nodeId,
          value,
          actorId: socket.user.id,
        });
      } catch {
        // silently ignore unauthorized updates
      }
    });

    safeOn(socket, "canvas:rotate", async (payload = {}) => {
      try {
        const parsed = socketSchemas.rotate.safeParse(payload);
        if (!parsed.success) return;
        const { workspaceId, nodeId, rotation } = parsed.data;
        if (!isInWorkspaceRoom(socket, workspaceId)) return;

        if (!(await relayNodeAccess(socket, workspaceId, nodeId))) return;

        socket.to(workspaceRoom(workspaceId)).emit("canvas:rotate", {
          workspaceId,
          nodeId,
          rotation,
          actorId: socket.user.id,
        });
      } catch {
        // silently ignore unauthorized updates
      }
    });

    safeOn(socket, "canvas:draft", async (payload = {}) => {
      try {
        const parsed = socketSchemas.draft.safeParse(payload);
        if (!parsed.success) return;
        const { workspaceId, draft } = parsed.data;
        if (!isInWorkspaceRoom(socket, workspaceId)) return;

        if (!canEditWorkspace(socket, workspaceId)) return;

        socket.to(workspaceRoom(workspaceId)).emit("canvas:draft", {
          workspaceId,
          draft,
          actorId: socket.user.id,
        });
      } catch {
        // silently ignore unauthorized updates
      }
    });

    // Soft text-edit lock. Sent when the editor opens and every ~10s while
    // it stays open (heartbeat); the lock expires 30s after the last one.
    safeOn(socket, "canvas:editing", async ({ workspaceId, nodeId } = {}, ack) => {
      try {
        if (typeof workspaceId !== "string" || typeof nodeId !== "string") return ack?.({ ok: false });
        if (!(await relayNodeAccess(socket, workspaceId, nodeId))) return ack?.({ ok: false, reason: "forbidden" });
        const result = await editLocks.acquire(workspaceId, nodeId, { userId: socket.user.id, name: socket.user.name, socketId: socket.id });
        if (!result.ok) {
          return ack?.({ ok: false, reason: "locked", holder: { userId: result.holder.userId, name: result.holder.name } });
        }
        socketMetaById.get(socket.id)?.editLocks.add(`${workspaceId}|${nodeId}`);
        socket.to(workspaceRoom(workspaceId)).emit("canvas:editing", {
          workspaceId,
          nodeId,
          userId: socket.user.id,
          name: socket.user.name,
          expiresAt: result.holder.expiresAt,
        });
        return ack?.({ ok: true, expiresAt: result.holder.expiresAt });
      } catch {
        return ack?.({ ok: false });
      }
    });

    // Current locks, for a canvas that mounts after workspace:join.
    safeOn(socket, "canvas:editing-list", async ({ workspaceId } = {}, ack) => {
      if (!isInWorkspaceRoom(socket, workspaceId)) return ack?.({ locks: [] });
      try {
        const locks = await editLocks.list(workspaceId);
        return ack?.({ locks: locks.map(({ nodeId, userId, name, expiresAt }) => ({ nodeId, userId, name, expiresAt })) });
      } catch {
        return ack?.({ locks: [] });
      }
    });

    safeOn(socket, "canvas:editing-stop", async ({ workspaceId, nodeId } = {}) => {
      try {
        if (typeof workspaceId !== "string" || typeof nodeId !== "string") return;
        socketMetaById.get(socket.id)?.editLocks.delete(`${workspaceId}|${nodeId}`);
        if (await editLocks.release(workspaceId, nodeId, { userId: socket.user.id, socketId: socket.id })) {
          io.to(workspaceRoom(workspaceId)).emit("canvas:editing-stopped", { workspaceId, nodeId, userId: socket.user.id });
        }
      } catch {
        /* best effort: the lock expires on its own */
      }
    });

    // Phase 14/15 — chat handlers (typing, channel room subscribe, message broadcasts)
    registerChatHandlers(io, socket, store);

    socket.on("disconnect", async (reason) => {
      // Presence is released per socket; the user stays online while any of
      // their sockets (on any instance) is still in the workspace.
      const meta = socketMetaById.get(socket.id);
      socketMetaById.delete(socket.id);
      try {
        for (const workspaceId of meta?.joinedWorkspaces || []) {
          await leaveWorkspaceForSocket(socket, workspaceId);
        }
        // A closed tab releases its edit locks at once (not after the TTL).
        const lockWorkspaces = new Set([...(meta?.editLocks || [])].map((entry) => entry.split("|")[0]));
        for (const workspaceId of lockWorkspaces) {
          await releaseEditLocks(workspaceId, { userId: socket.user.id, socketId: socket.id });
        }
        if (!socketsOfUser(socket.user.id).length) {
          await clearTypingForUser(store, socket.user.id);
        }
      } catch (error) {
        logger.warn("presence cleanup on disconnect failed", { message: error?.message });
      }
      logger.debug(`🔌 Socket disconnected: ${socket.id} | Reason: ${reason}`);
    });
  });

  logger.info("⚡ Socket.IO initialized successfully.");
  return io;
};

// Graceful shutdown: close Socket.IO and the adapter's Redis connections.
const closeSocket = async () => {
  clearInterval(heartbeatTimer);
  if (io) {
    await new Promise((resolve) => io.close(() => resolve()));
    io = undefined;
  }
  await Promise.allSettled(adapterClients.map((client) => client.quit()));
  adapterClients = [];
  await store?.close();
  store = undefined;
};

const getIO = () => {
  if (!io) {
    throw new Error("Socket.IO not initialized. Call initSocket(server) first.");
  }
  return io;
};

const emitWorkspaceEvent = (workspaceId, eventName, payload) => {
  if (!io || !workspaceId || !eventName) {
    return;
  }

  io.to(workspaceRoom(workspaceId)).emit(eventName, payload);
};

// Like emitWorkspaceEvent, but only for the given users' sockets that are in
// the workspace right now (private channel events).
const emitWorkspaceEventToUsers = async (workspaceId, userIds, eventName, payload) => {
  if (!io || !workspaceId || !eventName || !userIds.length) return;

  const sockets = await io.in(workspaceRoom(workspaceId)).fetchSockets();
  const targets = sockets
    .filter((socket) => userIds.some((userId) => socket.rooms.has(userRoom(userId))))
    .map((socket) => socket.id);
  if (targets.length) io.to(targets).emit(eventName, payload);
};

export {
  initSocket,
  closeSocket,
  syncAccessChange,
  getIO,
  emitWorkspaceEvent,
  emitWorkspaceEventToUsers,
  notifyWorkspaceDeleted,
  revokeWorkspaceAccess,
  notifyRoleChanged,
  isInWorkspaceRoom,
  workspaceRoom,
  userRoom,
};
