import {
  createWorkspace,
  findWorkspaceById,
  findWorkspacesByIds,
  findWorkspacesByOwner,
  isWorkspaceHiddenFor,
  sanitizeWorkspace,
  setWorkspaceHiddenFor,
  updateWorkspaceById,
} from "../models/workspace.model.js";
import { findMembersByWorkspace, findMembershipsForUser } from "../models/workspace-member.model.js";
import { purgeWorkspaceData } from "./workspace-purge.service.js";
import { notifyWorkspaceDeleted } from "../socket/socket.service.js";
import logger from "../utils/logger.util.js";
import { parsePaging, toPage } from "../utils/pagination.util.js";
import { seedChannelsForWorkspace } from "./channel.service.js";

const WORKSPACE_PAGE = { defaultLimit: 100, maxLimit: 200 };

const listUserWorkspaces = async (ownerId, { includeHidden = false, query = null } = {}) => {

  const [ownedWorkspaces, memberships] = await Promise.all([
    findWorkspacesByOwner(ownerId),
    findMembershipsForUser(ownerId),
  ]);

  const memberWorkspaceIds = memberships.map((membership) => membership.workspaceId?.toString()).filter(Boolean);
  const memberWorkspaces = memberWorkspaceIds.length ? await findWorkspacesByIds(memberWorkspaceIds) : [];
  const workspacesById = new Map();
  const memberRoleByWorkspaceId = new Map(
    memberships
      .filter((membership) => membership.workspaceId)
      .map((membership) => [membership.workspaceId.toString(), membership.role || "Viewer"])
  );

  for (const workspace of [...ownedWorkspaces, ...memberWorkspaces]) {
    const sanitized = sanitizeWorkspace(workspace);
    const workspaceId = workspace._id.toString();
    const currentUserRole = workspace.ownerId.toString() === ownerId
      ? "Lead"
      : memberRoleByWorkspaceId.get(workspaceId) || "Viewer";

    workspacesById.set(workspaceId, {
      ...sanitized,
      hidden: isWorkspaceHiddenFor(workspace, ownerId),
      currentUserRole,
    });
  }

   const all = Array.from(workspacesById.values());
  const visible = includeHidden ? all : all.filter((workspace) => !workspace.hidden);

  const sorted = visible.sort((left, right) => {
    const leftDate = new Date(left.updatedAt || left.createdAt || 0).getTime();
    const rightDate = new Date(right.updatedAt || right.createdAt || 0).getTime();
    return rightDate - leftDate || String(left.id).localeCompare(String(right.id));
  });

  // Internal callers (hidden list) get everything; the REST list is paged.
  if (!query) return sorted;
  const paging = parsePaging(query, WORKSPACE_PAGE);
  return toPage(sorted.slice(paging.offset, paging.offset + paging.limit + 1), paging);
};
const getWorkspace = async (workspaceId, ownerId) => {
  const workspace = await findWorkspaceById(workspaceId);

  if (!workspace) {
    const error = new Error("Workspace not found");
    error.statusCode = 404;
    throw error;
  }

  let currentUserRole = "Lead";

  if (workspace.ownerId.toString() !== ownerId) {
    const memberships = await findMembershipsForUser(ownerId);
    const membership = memberships.find((entry) => entry.workspaceId?.toString() === workspaceId);

    if (!membership) {
      const error = new Error("Workspace not found");
      error.statusCode = 404;
      throw error;
    }

    currentUserRole = membership.role || "Viewer";
  }

  return {
    ...sanitizeWorkspace(workspace),
    hidden: isWorkspaceHiddenFor(workspace, ownerId),
    currentUserRole,
  };
};

const createUserWorkspace = async ({ title, description }, ownerId) => {
  const workspace = await createWorkspace({ title, description, ownerId });
  await seedChannelsForWorkspace(workspace._id.toString(), ownerId); //  default channels
  return { ...sanitizeWorkspace(workspace), currentUserRole: "Lead" };
};

const updateUserWorkspace = async (workspaceId, ownerId, payload) => {

  const updateFields = {};

  if (payload.title !== undefined) {
    updateFields.title = payload.title.trim();
  }

  if (payload.description !== undefined) {
    updateFields.description = payload.description?.trim() || "";
  }

  const result = await updateWorkspaceById(workspaceId, ownerId, updateFields);
  const workspace = result;

  if (!workspace) {
    const error = new Error("Workspace not found");
    error.statusCode = 404;
    throw error;
  }

  // Only the owner gets here, and the owner is always a Lead.
  return {
    ...sanitizeWorkspace(workspace),
    hidden: isWorkspaceHiddenFor(workspace, ownerId),
    currentUserRole: "Lead",
  };
};

const deleteUserWorkspace = async (workspaceId, ownerId, confirmTitle) => {
  const workspace = await findWorkspaceById(workspaceId);

  if (!workspace || workspace.ownerId.toString() !== ownerId) {
    const error = new Error("Workspace not found");
    error.statusCode = 404;
    throw error;
  }

  if ((confirmTitle || "").trim() !== workspace.title) {
    const error = new Error("Workspace name confirmation does not match");
    error.statusCode = 400;
    throw error;
  }

  // Capture who belongs to the workspace before the membership rows go, so
  // their dashboards can be told even if they aren't inside the workspace.
  const memberUserIds = [
    workspace.ownerId.toString(),
    ...(await findMembersByWorkspace(workspaceId)).map((member) => member.userId.toString()),
  ];

  const counts = await purgeWorkspaceData(workspaceId);
  if (!counts.workspaces) {
    const error = new Error("Workspace not found");
    error.statusCode = 404;
    throw error;
  }

  logger.info("workspace deleted", { workspaceId, counts });
  await notifyWorkspaceDeleted(workspaceId, memberUserIds, ownerId);

  return { success: true };
};

// Hides or shows a workspace on this user's dashboard only.
const setWorkspaceHidden = async (workspaceId, userId, hidden) => {
  const workspace = await getWorkspace(workspaceId, userId);

  // Clear the old workspace-wide flag, otherwise the owner could never unhide.
  if (!hidden && workspace.ownerId === userId) {
    await updateWorkspaceById(workspaceId, userId, { hidden: false });
  }
  await setWorkspaceHiddenFor(workspaceId, userId, hidden);
  return getWorkspace(workspaceId, userId);
};

export { listUserWorkspaces, getWorkspace, createUserWorkspace, updateUserWorkspace, deleteUserWorkspace, setWorkspaceHidden };

export default {
  listUserWorkspaces,
  getWorkspace,
  createUserWorkspace,
  updateUserWorkspace,
  deleteUserWorkspace,
  setWorkspaceHidden,
};