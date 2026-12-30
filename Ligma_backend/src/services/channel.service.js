import {
  sanitizeChannel,
  findChannelsByWorkspace,
  findChannelById,
  findChannelByWorkspaceAndName,
  createChannel as createChannelModel,
  deleteChannel as deleteChannelModel,
  seedDefaultChannels,
} from "../models/channel.model.js";
import { assertWorkspaceAccess, assertWorkspaceEditAccess,getWorkspaceRole } from "./member.service.js";
import { emitWorkspaceEvent, emitWorkspaceEventToUsers } from "../socket/socket.service.js";
import { findWorkspaceById } from "../models/workspace.model.js";
import { findMembersByWorkspace } from "../models/workspace-member.model.js";
import logger from "../utils/logger.util.js";

const assertChannelVisible = async (channel, workspaceId, userId) => {
  if (channel.visibility !== "private") return;
  const role = await getWorkspaceRole(workspaceId, userId);
  const isCreator = channel.createdBy?.toString() === userId;
  if (role !== "Lead" && !isCreator) {
    const err = new Error("This channel is private");
    err.statusCode = 403;
    throw err;
  }
};

// Broadcasts a channel event to exactly the users who may see the channel
// (same rule as assertChannelVisible).
const emitChannelEvent = async (workspaceId, channel, eventName, payload) => {
  try {
    if (channel.visibility !== "private") {
      emitWorkspaceEvent(workspaceId, eventName, payload);
      return;
    }
    const [workspace, members] = await Promise.all([findWorkspaceById(workspaceId), findMembersByWorkspace(workspaceId)]);
    const creatorId = channel.createdBy?.toString();
    const userIds = members
      .filter((member) => member.role === "Lead" || member.userId.toString() === creatorId)
      .map((member) => member.userId.toString());
    if (workspace) userIds.push(workspace.ownerId.toString());
    await emitWorkspaceEventToUsers(workspaceId, userIds, eventName, payload);
  } catch (error) {
    logger.warn("channel event broadcast failed", { eventName, message: error?.message });
  }
};

const listChannels = async (workspaceId, actorId) => {
  await assertWorkspaceAccess(workspaceId, actorId);
  const channels = await findChannelsByWorkspace(workspaceId);
  const role = await getWorkspaceRole(workspaceId, actorId);
  const visible = channels.filter((c) => {
    if (c.visibility !== "private") return true;
    const isCreator = c.createdBy?.toString() === actorId;
    return role === "Lead" || isCreator;
  });
  return visible.map(sanitizeChannel);
};

const createChannel = async (workspaceId, actorId, data) => {
  await assertWorkspaceEditAccess(workspaceId, actorId);
  const rawName = String(data.name || "").trim().toLowerCase();
  if (!rawName) {
    const err = new Error("Channel name is required");
    err.statusCode = 400;
    throw err;
  }
  if (rawName.length < 1 || rawName.length > 40) {
    const err = new Error("Channel name must be between 1 and 40 characters");
    err.statusCode = 400;
    throw err;
  }
  if (!/^[\p{L}\p{M}\p{N}\-_ ]+$/u.test(rawName)) {
    const err = new Error("Channel name can only contain letters, numbers, dashes, underscores, and spaces");
    err.statusCode = 400;
    throw err;
  }
  const existing = await findChannelByWorkspaceAndName(workspaceId, rawName);
  if (existing) {
    const err = new Error("A channel with that name already exists");
    err.statusCode = 409;
    throw err;
  }
  const created = await createChannelModel({
    workspaceId,
    createdBy: actorId,
    name: rawName,
    description: String(data.description || "").slice(0, 300),
    visibility: data.visibility === "private" ? "private" : "public",
    isDefault: false,
  });
  const sanitized = sanitizeChannel(created);
  await emitChannelEvent(workspaceId, sanitized, "chat:channel-created", { channel: sanitized });
  return sanitized;
};

const deleteChannel = async (workspaceId, channelId, actorId) => {
  await assertWorkspaceEditAccess(workspaceId, actorId);
  const existing = await findChannelById(channelId);
  if (!existing || existing.workspaceId?.toString() !== workspaceId) {
    const err = new Error("Channel not found");
    err.statusCode = 404;
    throw err;
  }
  if (existing.isDefault) {
    const err = new Error("Default channels cannot be deleted");
    err.statusCode = 403;
    throw err;
  }
  await deleteChannelModel(channelId, workspaceId);
  await emitChannelEvent(workspaceId, existing, "chat:channel-deleted", { channelId, workspaceId });
};

const seedChannelsForWorkspace = async (workspaceId, ownerId) => {
  await seedDefaultChannels(workspaceId, ownerId);
};

export {
  
  listChannels,
  createChannel,
  deleteChannel,
  seedChannelsForWorkspace,
  assertChannelVisible,
  emitChannelEvent,
};

export default {
  
  listChannels,
  createChannel,
  deleteChannel,
  seedChannelsForWorkspace,
  assertChannelVisible,
  emitChannelEvent,
};
