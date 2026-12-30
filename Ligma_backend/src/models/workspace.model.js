import { ObjectId } from "mongodb";

import { getCollection } from "../config/db.config.js";
import { createIndexSafe } from "./index-util.js";

const COLLECTION_NAME = "workspaces";

const getWorkspacesCollection = () => getCollection(COLLECTION_NAME);

let workspaceIndexesReady = false;
let workspaceIndexesPromise = null;

const ensureWorkspaceIndexes = async () => {
  if (workspaceIndexesReady) {
    return;
  }

  if (!workspaceIndexesPromise) {
    workspaceIndexesPromise = (async () => {
      await createIndexSafe(getWorkspacesCollection(), { ownerId: 1, createdAt: -1 });
      workspaceIndexesReady = true;
    })().finally(() => {
      workspaceIndexesPromise = null;
    });
  }

  await workspaceIndexesPromise;
};

const sanitizeWorkspace = (workspace) => {
  if (!workspace) {
    return null;
  }

  const { hiddenBy, ...fields } = workspace;
  return {
    ...fields,
    id: workspace._id ? workspace._id.toString() : workspace.id,
    ownerId: workspace.ownerId ? workspace.ownerId.toString() : workspace.ownerId,
    hidden: Boolean(workspace.hidden),
  };
};

// Hiding is personal. The old workspace-wide flag was set by the owner, so it
// only counts for the owner.
const isWorkspaceHiddenFor = (workspace, userId) =>
  (workspace.hiddenBy || []).some((id) => id.toString() === userId) ||
  (Boolean(workspace.hidden) && workspace.ownerId.toString() === userId);

const setWorkspaceHiddenFor = async (workspaceId, userId, hidden) => {
  const id = new ObjectId(userId);
  return getWorkspacesCollection().findOneAndUpdate(
    { _id: new ObjectId(workspaceId) },
    hidden ? { $addToSet: { hiddenBy: id } } : { $pull: { hiddenBy: id } },
    { returnDocument: "after", includeResultMetadata: false }
  );
};

const findWorkspaceById = async (workspaceId) => getWorkspacesCollection().findOne({ _id: new ObjectId(workspaceId) });

// Only what the dashboard shows.
const WORKSPACE_LIST_PROJECTION = { title: 1, description: 1, ownerId: 1, hidden: 1, hiddenBy: 1, createdAt: 1, updatedAt: 1 };

const findWorkspacesByOwner = async (ownerId) =>
  getWorkspacesCollection()
    .find({ ownerId: new ObjectId(ownerId) }, { projection: WORKSPACE_LIST_PROJECTION })
    .sort({ createdAt: -1 })
    .toArray();

const findWorkspacesByIds = async (ids) =>
  getWorkspacesCollection()
    .find({ _id: { $in: ids.map((id) => new ObjectId(id)) } }, { projection: WORKSPACE_LIST_PROJECTION })
    .toArray();

const createWorkspace = async ({ title, description, ownerId }) => {
  const now = new Date();
  const workspaceDocument = {
    title: title.trim(),
    description: description?.trim() || "",
    ownerId: new ObjectId(ownerId),
    createdAt: now,
    updatedAt: now,
  };

  const result = await getWorkspacesCollection().insertOne(workspaceDocument);

  return {
    ...workspaceDocument,
    _id: result.insertedId,
  };
};

const updateWorkspaceById = async (workspaceId, ownerId, updateFields) => {
  const now = new Date();
  const updateDocument = {
    ...updateFields,
    updatedAt: now,
  };


  

  const result = await getWorkspacesCollection().findOneAndUpdate(
    { _id: new ObjectId(workspaceId), ownerId: new ObjectId(ownerId) },
    { $set: updateDocument },
    { returnDocument: "after", includeResultMetadata: false }
  );

  return result;
};
const deleteWorkspaceById = async (workspaceId, ownerId) =>
  getWorkspacesCollection().deleteOne({
    _id: new ObjectId(workspaceId),
    ownerId: new ObjectId(ownerId),
  });
export {
  COLLECTION_NAME,
  ensureWorkspaceIndexes,
  sanitizeWorkspace,
  isWorkspaceHiddenFor,
  setWorkspaceHiddenFor,
  findWorkspaceById,
  findWorkspacesByOwner,
  findWorkspacesByIds,
  createWorkspace,
  updateWorkspaceById,
  deleteWorkspaceById,
};

export default {
  COLLECTION_NAME,
  ensureWorkspaceIndexes,
  sanitizeWorkspace,
  isWorkspaceHiddenFor,
  setWorkspaceHiddenFor,
  findWorkspaceById,
  findWorkspacesByOwner,
  findWorkspacesByIds,
  createWorkspace,
  updateWorkspaceById,
  deleteWorkspaceById,
};