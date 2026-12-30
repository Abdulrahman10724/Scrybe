import { ObjectId } from "mongodb";

import { getCollection } from "../config/db.config.js";
import { parsePaging, toPage } from "../utils/pagination.util.js";
import { findUserById } from "../models/user.model.js";
import { findWorkspaceById, sanitizeWorkspace } from "../models/workspace.model.js";
import {
  findMembersByWorkspace,
  findWorkspaceMember,
  removeMember,
  sanitizeWorkspaceMember,
  updateMemberRole,
} from "../models/workspace-member.model.js";
import { listInvitationsByWorkspace, sanitizeInvitation } from "../models/invitation.model.js";

const ALLOWED_ROLES = ["Contributor", "Viewer"];
const NODE_ALLOWED_ROLES = ["Lead", "Contributor", "Viewer"];

// Asserts the requesting user is a Lead of the workspace (owner or Lead member)
const assertWorkspaceLead = async (workspaceId, userId) => {
  const workspace = await findWorkspaceById(workspaceId);

  if (!workspace) {
    const error = new Error("Workspace not found");
    error.statusCode = 404;
    throw error;
  }

  // Owner is always a Lead
  if (workspace.ownerId.toString() === userId) {
    return sanitizeWorkspace(workspace);
  }

  const member = await findWorkspaceMember(workspaceId, userId);

  if (!member || member.role !== "Lead") {
    const error = new Error("Only workspace Leads can perform this action");
    error.statusCode = 403;
    throw error;
  }

  return sanitizeWorkspace(workspace);
};

// Asserts the requesting user has access to the workspace (any role)
const assertWorkspaceAccess = async (workspaceId, userId) => {
  const workspace = await findWorkspaceById(workspaceId);

  if (!workspace) {
    const error = new Error("Workspace not found");
    error.statusCode = 404;
    throw error;
  }

  if (workspace.ownerId.toString() === userId) {
    return sanitizeWorkspace(workspace);
  }

  const member = await findWorkspaceMember(workspaceId, userId);

  if (!member) {
    const error = new Error("Access denied");
    error.statusCode = 403;
    throw error;
  }

  return sanitizeWorkspace(workspace);
};

// Asserts the requesting user can modify workspace resources (owner, Lead, Contributor)
const assertWorkspaceEditAccess = async (workspaceId, userId) => {
  const workspace = await findWorkspaceById(workspaceId);

  if (!workspace) {
    const error = new Error("Workspace not found");
    error.statusCode = 404;
    throw error;
  }

  if (workspace.ownerId.toString() === userId) {
    return sanitizeWorkspace(workspace);
  }

  const member = await findWorkspaceMember(workspaceId, userId);

  if (!member) {
    const error = new Error("Access denied");
    error.statusCode = 403;
    throw error;
  }

  if (member.role === "Viewer") {
    const error = new Error("Viewer role has read-only access");
    error.statusCode = 403;
    throw error;
  }

  return sanitizeWorkspace(workspace);
};

const getWorkspaceRole = async (workspaceId, userId) => {
  const workspace = await findWorkspaceById(workspaceId);

  if (!workspace) {
    const error = new Error("Workspace not found");
    error.statusCode = 404;
    throw error;
  }

  if (workspace.ownerId.toString() === userId) {
    return "Lead";
  }

  const member = await findWorkspaceMember(workspaceId, userId);
  return member?.role || "Viewer";
};

const listWorkspaceRoles = async (workspaceId) => {
  const workspace = await findWorkspaceById(workspaceId);

  if (!workspace) {
    const error = new Error("Workspace not found");
    error.statusCode = 404;
    throw error;
  }

  const members = await findMembersByWorkspace(workspaceId);
  const roles = new Set(["Lead"]);

  for (const member of members) {
    if (member?.role) {
      roles.add(member.role);
    }
  }

  return Array.from(roles);
};
// ❌ Hata do: normalizeNodeAllowedRoles

// ✅ Naya function — validate that every submitted userId is actually
// a real workspace member (Lead/Contributor only, never Viewer)
const normalizeNodeAllowedUserIds = async (workspaceId, allowedUserIds) => {
  if (!Array.isArray(allowedUserIds)) {
    const error = new Error("allowedUserIds must be an array");
    error.statusCode = 400;
    throw error;
  }

  const normalized = [...new Set(allowedUserIds.map((id) => String(id || "").trim()).filter(Boolean))];

  // Empty array is valid — it means "unrestricted" (all Contributors can edit)
  if (!normalized.length) {
    return [];
  }

  const workspace = await findWorkspaceById(workspaceId);
  if (!workspace) {
    const error = new Error("Workspace not found");
    error.statusCode = 404;
    throw error;
  }

  const members = await findMembersByWorkspace(workspaceId);
  const eligibleUserIds = new Set(
    members.filter((m) => m.role === "Contributor").map((m) => m.userId.toString())
  );
  // Lead/owner is always implicitly allowed, no need to include them in the list,
  // but if the frontend sends the owner's id too, that's harmless — just filter to
  // valid Contributor ids only (Viewers can never be granted edit access here).
  const invalidIds = normalized.filter(
    (id) => id !== workspace.ownerId.toString() && !eligibleUserIds.has(id)
  );

  if (invalidIds.length) {
    const error = new Error("One or more selected members are not valid Contributors of this workspace");
    error.statusCode = 400;
    throw error;
  }

  // Strip the owner id out if present — it's redundant since Lead always has access
  return normalized.filter((id) => id !== workspace.ownerId.toString());
};

const canViewNode = (node, workspaceRole) => {
  return Boolean(node) && workspaceRole !== "Viewer" ? true : Boolean(node);
};

// ✅ Updated: check specific userId membership instead of generic role
const canMutateNode = (node, workspaceRole, userId) => {
  if (!node) {
    return false;
  }

  if (workspaceRole === "Lead") {
    return true;
  }

  if (workspaceRole === "Viewer" || node.locked) {
    return false;
  }

  // Contributor: unrestricted (empty list) means everyone with Contributor role can edit;
  // otherwise only explicitly-allowed members can edit this specific node.
  const allowedUserIds = Array.isArray(node.allowedUserIds) ? node.allowedUserIds : [];
  if (!allowedUserIds.length) {
    return true;
  }

  return allowedUserIds.includes(String(userId));
};

const canLockNode = (workspaceRole) => workspaceRole === "Lead";
const MEMBER_PAGE = { defaultLimit: 200, maxLimit: 500 };

// Page 0 starts with the (synthesized) owner entry. Member profiles are
// fetched in one $in query (it was one query per member).
const listWorkspaceMembers = async (workspaceId, requesterId, query = {}) => {
  await assertWorkspaceAccess(workspaceId, requesterId);

  const paging = parsePaging(query, MEMBER_PAGE);
  const workspace = await findWorkspaceById(workspaceId);
  const members = await getCollection("workspaceMembers")
    // The owner is listed separately below, never as a regular member.
    .find({ workspaceId: new ObjectId(workspaceId), userId: { $ne: workspace.ownerId } })
    .sort({ joinedAt: 1, _id: 1 })
    .skip(paging.offset)
    .limit(paging.limit + 1)
    .toArray();
  const { items, pagination } = toPage(members, paging);

  const userIds = [...items.map((member) => member.userId), ...(paging.offset === 0 ? [workspace.ownerId] : [])];
  const users = await getCollection("users")
    .find({ _id: { $in: userIds } }, { projection: { name: 1, email: 1, avatarUrl: 1 } })
    .toArray();
  const userById = new Map(users.map((user) => [user._id.toString(), user]));
  const profile = (id) => {
    const user = userById.get(id.toString());
    return { name: user?.name || "Unknown", email: user?.email || "", avatarUrl: user?.avatarUrl || null };
  };

  const hydrated = items.map((member) => ({ ...sanitizeWorkspaceMember(member), ...profile(member.userId) }));
  if (paging.offset > 0) return { members: hydrated, pagination };

  const ownerEntry = {
    id: `owner-${workspace._id.toString()}`,
    workspaceId: workspace._id.toString(),
    userId: workspace.ownerId.toString(),
    role: "Lead",
    isOwner: true,
    ...profile(workspace.ownerId),
    joinedAt: workspace.createdAt,
  };
  return { members: [ownerEntry, ...hydrated], pagination };
};

const changeMemberRole = async (workspaceId, targetUserId, newRole, requesterId) => {

  if (!ALLOWED_ROLES.includes(newRole)) {
    const error = new Error(`Invalid role. Allowed roles: ${ALLOWED_ROLES.join(", ")}`);
    error.statusCode = 400;
    throw error;
  }

  await assertWorkspaceLead(workspaceId, requesterId);

  const workspace = await findWorkspaceById(workspaceId);
  if (workspace.ownerId.toString() === targetUserId) {
    const error = new Error("Cannot change the role of the workspace owner");
    error.statusCode = 400;
    throw error;
  }

  const member = await findWorkspaceMember(workspaceId, targetUserId);
  if (!member) {
    const error = new Error("Member not found in this workspace");
    error.statusCode = 404;
    throw error;
  }

  const updated = await updateMemberRole(workspaceId, targetUserId, newRole);
  return sanitizeWorkspaceMember(updated);
};

const removeWorkspaceMember = async (workspaceId, targetUserId, requesterId) => {
  await assertWorkspaceLead(workspaceId, requesterId);

  const workspace = await findWorkspaceById(workspaceId);
  if (workspace.ownerId.toString() === targetUserId) {
    const error = new Error("Cannot remove the workspace owner");
    error.statusCode = 400;
    throw error;
  }

  const member = await findWorkspaceMember(workspaceId, targetUserId);
  if (!member) {
    const error = new Error("Member not found in this workspace");
    error.statusCode = 404;
    throw error;
  }

  await removeMember(workspaceId, targetUserId);
  return detachUserFromWorkspaceContent(workspaceId, targetUserId);
};

// After removal the user must not linger in node permissions or own tasks.
// Returns the touched node/task ids so the caller can broadcast updates.
const detachUserFromWorkspaceContent = async (workspaceId, userId) => {
  const workspaceFilter = { workspaceId: new ObjectId(workspaceId) };
  const userIds = [userId, new ObjectId(userId)];

  const nodes = getCollection("canvasNodes");
  const affectedNodes = await nodes
    .find({ ...workspaceFilter, allowedUserIds: { $in: userIds } })
    .project({ _id: 1 })
    .toArray();
  if (affectedNodes.length) {
    await nodes.updateMany(
      { _id: { $in: affectedNodes.map((node) => node._id) } },
      { $pull: { allowedUserIds: { $in: userIds } }, $set: { updatedAt: new Date() } },
    );
  }

  const tasks = getCollection("tasks");
  const affectedTasks = await tasks
    .find({ ...workspaceFilter, assigneeId: { $in: userIds } })
    .project({ _id: 1 })
    .toArray();
  if (affectedTasks.length) {
    await tasks.updateMany(
      { _id: { $in: affectedTasks.map((task) => task._id) } },
      { $set: { assigneeId: null, updatedAt: new Date() } },
    );
  }

  return {
    nodeIds: affectedNodes.map((node) => node._id.toString()),
    taskIds: affectedTasks.map((task) => task._id.toString()),
  };
};

const listPendingInvitations = async (workspaceId, requesterId) => {
  await assertWorkspaceLead(workspaceId, requesterId);
  const invitations = await listInvitationsByWorkspace(workspaceId);
  return invitations
    .filter((inv) => inv.status === "Pending")
    .map((inv) => sanitizeInvitation(inv));
};

export {
  assertWorkspaceLead,
  assertWorkspaceAccess,
  assertWorkspaceEditAccess,
  getWorkspaceRole,
  listWorkspaceRoles,
  normalizeNodeAllowedUserIds,
  canViewNode,
  canMutateNode,
  canLockNode,
  listWorkspaceMembers,
  changeMemberRole,
  removeWorkspaceMember,
  listPendingInvitations,
};

export default {
  assertWorkspaceLead,
  assertWorkspaceAccess,
  assertWorkspaceEditAccess,
  getWorkspaceRole,
  listWorkspaceRoles,
  normalizeNodeAllowedUserIds,
  canViewNode,
  canMutateNode,
  canLockNode,
  listWorkspaceMembers,
  changeMemberRole,
  removeWorkspaceMember,
  listPendingInvitations,
};
