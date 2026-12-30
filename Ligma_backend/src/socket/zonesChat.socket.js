// Chat socket handlers: channel room subscribe/unsubscribe and typing
// indicators. Typing state lives in the shared presence store (Redis with a
// 6s TTL when enabled), so it is cleaned up across instances and expires on
// its own if an instance crashes. Message broadcasts go out from the REST
// layer (emitWorkspaceEvent).

import { assertWorkspaceAccess } from "../services/member.service.js";
import { assertChannelVisible } from "../services/channel.service.js";
import { findChannelById } from "../models/channel.model.js";
import safeOn from "./safe-on.js";

let _io = null;

// Same relay guard as socket.service.js (kept local to avoid a circular
// import): membership of the workspace room is revoked on member removal.
const inWorkspaceRoom = (socket, workspaceId) =>
  typeof workspaceId === "string" && socket.rooms.has(`workspace:${workspaceId}`);

const roomForChannel = (workspaceId, channelId) => `workspace:${workspaceId}:channel:${channelId}`;

const emitStoppedTyping = (entries, userId) => {
  if (!_io) return;
  for (const { workspaceId, channelId } of entries) {
    _io.to(roomForChannel(workspaceId, channelId)).emit("chat:stopped-typing", { workspaceId, channelId, userId });
  }
};

const registerChatHandlers = (io, socket, store) => {
  _io = io;

  safeOn(socket, "chat:join-channel", async ({ workspaceId, channelId } = {}, ack) => {
    try {
      if (!workspaceId || !channelId) throw new Error("workspaceId and channelId required");
      await assertWorkspaceAccess(workspaceId, socket.user.id);
      const channel = await findChannelById(channelId);
      if (!channel || channel.workspaceId?.toString() !== workspaceId) {
        throw new Error("Channel not found");
      }
      await assertChannelVisible(channel, workspaceId, socket.user.id);
      socket.join(roomForChannel(workspaceId, channelId));
      ack?.({ success: true });
    } catch (error) {
      ack?.({ success: false, message: error.message || "Unable to join channel" });
    }
  });

  safeOn(socket, "chat:leave-channel", async ({ workspaceId, channelId } = {}, ack) => {
    try {
      if (!workspaceId || !channelId) throw new Error("workspaceId and channelId required");
      socket.leave(roomForChannel(workspaceId, channelId));
      ack?.({ success: true });
    } catch (error) {
      ack?.({ success: false, message: error.message || "Unable to leave channel" });
    }
  });

  safeOn(socket, "chat:typing", async ({ workspaceId, channelId } = {}, ack) => {
    try {
      if (!workspaceId || typeof channelId !== "string" || !channelId) return;
      // Room membership is revoked on removal on every instance, so it is
      // the access check here (no MongoDB query per keystroke).
      if (!inWorkspaceRoom(socket, workspaceId)) return;
      socket.to(roomForChannel(workspaceId, channelId)).emit("chat:typing", {
        workspaceId,
        channelId,
        userId: socket.user.id,
        name: socket.user.name,
        avatarUrl: socket.user.avatarUrl || null,
      });
      await store.typingStart(workspaceId, channelId, socket.user.id);
      ack?.({ success: true });
    } catch (error) {
      ack?.({ success: false, message: error.message || "Unable to emit typing" });
    }
  });

  safeOn(socket, "chat:stopped-typing", async ({ workspaceId, channelId } = {}, ack) => {
    try {
      if (!workspaceId || typeof channelId !== "string" || !channelId) return;
      if (!inWorkspaceRoom(socket, workspaceId)) return;
      socket.to(roomForChannel(workspaceId, channelId)).emit("chat:stopped-typing", {
        workspaceId,
        channelId,
        userId: socket.user.id,
      });
      await store.typingStop(workspaceId, channelId, socket.user.id);
      ack?.({ success: true });
    } catch {
      ack?.({ success: false });
    }
  });
};

// A user's socket went away, or they lost access to a workspace: tell the
// channel rooms they stopped typing.
const clearTypingForUser = async (store, userId, workspaceId = null) => {
  const entries = await store.takeTyping(userId, workspaceId);
  emitStoppedTyping(entries, userId);
};

export { registerChatHandlers, clearTypingForUser, roomForChannel };

export default { registerChatHandlers, clearTypingForUser };
