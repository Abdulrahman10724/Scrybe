import { ObjectId } from "mongodb";

import { getCollection } from "../config/db.config.js";
import { createIndexSafe } from "./index-util.js";

const COLLECTION_NAME = "canvasNodes";

const getCanvasNodesCollection = () => getCollection(COLLECTION_NAME);

const VALID_NODE_TYPES = ["sticky", "text", "rectangle", "circle", "arrow", "diamond", "triangle", "line"];
// Empty array = unrestricted: every Contributor (+ Lead, always) can edit.
const DEFAULT_ALLOWED_USER_IDS = [];

let canvasNodeIndexesReady = false;
let canvasNodeIndexesPromise = null;

const ensureCanvasNodeIndexes = async () => {
  if (canvasNodeIndexesReady) return;

  if (!canvasNodeIndexesPromise) {
    canvasNodeIndexesPromise = (async () => {
      await createIndexSafe(getCanvasNodesCollection(), { workspaceId: 1, createdAt: -1 });
      await createIndexSafe(getCanvasNodesCollection(), { workspaceId: 1, type: 1 });
      canvasNodeIndexesReady = true;
    })().finally(() => {
      canvasNodeIndexesPromise = null;
    });
  }

  await canvasNodeIndexesPromise;
};

// List payload: no AI bookkeeping defaults for fields the client never reads.
const sanitizeCanvasNodeForList = (node) => {
  const sanitized = sanitizeCanvasNode(node);
  for (const key of ["aiClassifiedAt", "aiClassificationJobId", "aiClassificationTitle", "aiClassificationDescription", "aiReferences", "aiEmails"]) {
    delete sanitized[key];
  }
  return sanitized;
};

const sanitizeCanvasNode = (node) => {
  if (!node) return null;

  return {
    ...node,
    id: node._id ? node._id.toString() : node.id,
    workspaceId: node.workspaceId ? node.workspaceId.toString() : node.workspaceId,
    createdById: node.createdById ? node.createdById.toString() : node.createdById,
    lockedBy: node.lockedBy ? node.lockedBy.toString() : null,
    locked: Boolean(node.locked),
    lockedAt: node.lockedAt ? new Date(node.lockedAt).toISOString() : null,
    parentNodeId: node.parentNodeId ? node.parentNodeId.toString() : null,
    allowedUserIds: Array.isArray(node.allowedUserIds)
      ? [...new Set(node.allowedUserIds.map((id) => id.toString()))]
      : [...DEFAULT_ALLOWED_USER_IDS],
    aiClassification: node.aiClassification || null,
    aiClassifiedAt: node.aiClassifiedAt ? new Date(node.aiClassifiedAt).toISOString() : null,
    aiClassificationJobId: node.aiClassificationJobId || null,
    aiClassificationTitle: node.aiClassificationTitle || "",
    aiClassificationDescription: node.aiClassificationDescription || "",
    aiReferences: Array.isArray(node.aiReferences) ? [...node.aiReferences] : [],
    aiEmails: Array.isArray(node.aiEmails) ? [...node.aiEmails] : [],
    // Bumped only by text/label changes (optimistic concurrency, B11).
    textVersion: Number.isInteger(node.textVersion) ? node.textVersion : 0,
  };
};

// Fields the canvas renders. The AI bookkeeping fields (classification job
// id, extracted title/description/references/emails) are server-side only.
const NODE_LIST_PROJECTION = {
  workspaceId: 1,
  createdById: 1,
  type: 1,
  x: 1,
  y: 1,
  data: 1,
  locked: 1,
  lockedBy: 1,
  lockedAt: 1,
  allowedUserIds: 1,
  parentNodeId: 1,
  aiClassification: 1,
  textVersion: 1,
  createdAt: 1,
  updatedAt: 1,
};

const findNodesByWorkspace = async (workspaceId, { limit = 0 } = {}) => {
  const cursor = getCanvasNodesCollection()
    .find({ workspaceId: new ObjectId(workspaceId) }, { projection: NODE_LIST_PROJECTION })
    .sort({ createdAt: 1 });
  if (limit) cursor.limit(limit);
  return cursor.toArray();
};

const findNodeById = async (nodeId) =>
  getCanvasNodesCollection().findOne({ _id: new ObjectId(nodeId) });

// Only what the realtime permission check needs (socket/access-cache.js).
const findNodeAccessInfo = async (nodeId) =>
  ObjectId.isValid(nodeId)
    ? getCanvasNodesCollection().findOne(
        { _id: new ObjectId(nodeId) },
        { projection: { workspaceId: 1, type: 1, locked: 1, allowedUserIds: 1, createdById: 1 } },
      )
    : null;
const createNode = async ({ workspaceId, createdById, type, x, y, data, parentNodeId = null }) => {
  const now = new Date();
  const nodeDocument = {
    workspaceId: new ObjectId(workspaceId),
    createdById: new ObjectId(createdById),
    type,
    x,
    y,
    data: data || {},
    locked: false,
    lockedBy: null,
    lockedAt: null,
    allowedUserIds: [...DEFAULT_ALLOWED_USER_IDS],
    aiClassification: null,
    aiClassifiedAt: null,
    aiClassificationJobId: null,
    aiClassificationTitle: "",
    aiClassificationDescription: "",
    aiReferences: [],
    aiEmails: [],
    parentNodeId: parentNodeId ? new ObjectId(parentNodeId) : null,
    textVersion: 0,
    createdAt: now,
    updatedAt: now,
  };

  const result = await getCanvasNodesCollection().insertOne(nodeDocument);

  return { ...nodeDocument, _id: result.insertedId };
};
// `expectedTextVersion` (optional): only update if the node's text version
// still matches (returns null otherwise); `bumpTextVersion` increments it.
const updateNode = async (nodeId, workspaceId, updateFields, { expectedTextVersion, bumpTextVersion = false } = {}) => {
  const now = new Date();
  const filter = { _id: new ObjectId(nodeId), workspaceId: new ObjectId(workspaceId) };
  if (Number.isInteger(expectedTextVersion)) {
    filter.$or =
      expectedTextVersion === 0
        ? [{ textVersion: 0 }, { textVersion: { $exists: false } }]
        : [{ textVersion: expectedTextVersion }];
  }
  return getCanvasNodesCollection().findOneAndUpdate(
    filter,
    { $set: { ...updateFields, updatedAt: now }, ...(bumpTextVersion ? { $inc: { textVersion: 1 } } : {}) },
    { returnDocument: "after", includeResultMetadata: false }
  );
};

const deleteNode = async (nodeId, workspaceId) =>
  getCanvasNodesCollection().deleteOne({
    _id: new ObjectId(nodeId),
    workspaceId: new ObjectId(workspaceId),
  });

export {
  COLLECTION_NAME,
  VALID_NODE_TYPES,
  DEFAULT_ALLOWED_USER_IDS,
  ensureCanvasNodeIndexes,
  sanitizeCanvasNode,
  sanitizeCanvasNodeForList,
  findNodesByWorkspace,
  findNodeById,
  findNodeAccessInfo,
  createNode,
  updateNode,
  deleteNode,
};

export default {
  COLLECTION_NAME,
  VALID_NODE_TYPES,
  DEFAULT_ALLOWED_USER_IDS,
  ensureCanvasNodeIndexes,
  sanitizeCanvasNode,
  sanitizeCanvasNodeForList,
  findNodesByWorkspace,
  findNodeById,
  findNodeAccessInfo,
  createNode,
  updateNode,
  deleteNode,
};