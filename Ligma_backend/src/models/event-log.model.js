import { ObjectId } from "mongodb";

import { getCollection } from "../config/db.config.js";
import { createIndexSafe } from "./index-util.js";

const COLLECTION_NAME = "eventLogs";

const getEventLogsCollection = () => getCollection(COLLECTION_NAME);

const EVENT_TYPES = Object.freeze({
  NODE_CREATED: "NODE_CREATED",
  NODE_UPDATED: "NODE_UPDATED",
  NODE_MOVED: "NODE_MOVED",
  NODE_RESIZED: "NODE_RESIZED",
  NODE_DELETED: "NODE_DELETED",
  NODE_LOCKED: "NODE_LOCKED",
  NODE_UNLOCKED: "NODE_UNLOCKED",
  NODE_PERMISSION_CHANGED: "NODE_PERMISSION_CHANGED",
  TASK_CREATED: "TASK_CREATED",
  TASK_UPDATED: "TASK_UPDATED",
  TASK_DELETED: "TASK_DELETED",
});

const VALID_EVENT_TYPES = Object.values(EVENT_TYPES);

let eventLogIndexesReady = false;
let eventLogIndexesPromise = null;

const ensureEventLogIndexes = async () => {
  if (eventLogIndexesReady) {
    return;
  }

  if (!eventLogIndexesPromise) {
    eventLogIndexesPromise = (async () => {
      const collection = getEventLogsCollection();
      await createIndexSafe(collection, { workspaceId: 1, createdAt: -1 });
      // Cursor pagination (history, replay): total order on (createdAt, _id).
      await createIndexSafe(collection, { workspaceId: 1, createdAt: -1, _id: -1 });
      await createIndexSafe(collection, { workspaceId: 1, eventType: 1, createdAt: -1 });
      await createIndexSafe(collection, { workspaceId: 1, nodeId: 1, createdAt: -1 });
      await createIndexSafe(collection, { workspaceId: 1, taskId: 1, createdAt: -1 });
      eventLogIndexesReady = true;
    })().finally(() => {
      eventLogIndexesPromise = null;
    });
  }

  await eventLogIndexesPromise;
};

const sanitizeEventLog = (event) => {
  if (!event) return null;

  return {
    ...event,
    id: event._id ? event._id.toString() : event.id,
    workspaceId: event.workspaceId ? event.workspaceId.toString() : event.workspaceId,
    nodeId: event.nodeId ? event.nodeId.toString() : null,
    taskId: event.taskId ? event.taskId.toString() : null,
    userId: event.userId ? event.userId.toString() : event.userId,
  };
};

const insertEventLog = async (eventDocument) => {
  const result = await getEventLogsCollection().insertOne(eventDocument);
  return { ...eventDocument, _id: result.insertedId };
};

// Only what the history feed and the replay engine read.
const EVENT_PROJECTION = { workspaceId: 1, userId: 1, eventType: 1, nodeId: 1, taskId: 1, payload: 1, createdAt: 1 };

// Cursor = "<createdAt ms>_<_id hex>" of the last event of the previous page.
const encodeEventCursor = (event) => `${new Date(event.createdAt).getTime()}_${event._id.toString()}`;
const decodeEventCursor = (cursor) => {
  const match = /^(\d{1,15})_([a-f0-9]{24})$/i.exec(String(cursor || ""));
  return match ? { createdAt: new Date(Number(match[1])), id: new ObjectId(match[2]) } : null;
};

// One page of a workspace's events in a total order (createdAt, _id):
// direction "desc" = newest first (history), "asc" = oldest first (replay).
const listEventPage = async (workspaceId, { limit, cursor = null, direction = "desc" }) => {
  const filter = { workspaceId: new ObjectId(workspaceId) };
  const after = decodeEventCursor(cursor);
  if (after) {
    const op = direction === "desc" ? "$lt" : "$gt";
    filter.$or = [{ createdAt: { [op]: after.createdAt } }, { createdAt: after.createdAt, _id: { [op]: after.id } }];
  }
  const order = direction === "desc" ? -1 : 1;
  const rows = await getEventLogsCollection()
    .find(filter, { projection: EVENT_PROJECTION })
    .sort({ createdAt: order, _id: order })
    .limit(limit + 1)
    .toArray();
  const hasMore = rows.length > limit;
  const events = hasMore ? rows.slice(0, limit) : rows;
  return { events, nextCursor: hasMore ? encodeEventCursor(events[events.length - 1]) : null };
};

const countEventLogs = async (workspaceId) =>
  getEventLogsCollection().countDocuments({ workspaceId: new ObjectId(workspaceId) });

const listEventLogsByWorkspace = async (workspaceId, limit = 100) =>
  getEventLogsCollection()
    .find({ workspaceId: new ObjectId(workspaceId) })
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray();

export {
  COLLECTION_NAME,
  EVENT_TYPES,
  VALID_EVENT_TYPES,
  ensureEventLogIndexes,
  sanitizeEventLog,
  insertEventLog,
  listEventLogsByWorkspace,
  listEventPage,
  countEventLogs,
  encodeEventCursor,
  decodeEventCursor,
};

export default {
  COLLECTION_NAME,
  EVENT_TYPES,
  VALID_EVENT_TYPES,
  ensureEventLogIndexes,
  sanitizeEventLog,
  insertEventLog,
  listEventLogsByWorkspace,
};