import {
  createCanvasNode,
  deleteCanvasNode,
  listCanvasNodes,
  lockCanvasNode,
  unlockCanvasNode,
  updateCanvasNodePermissions,
  updateCanvasNode,
} from "../services/canvas-node.service.js";
import { emitWorkspaceEvent, syncAccessChange } from "../socket/socket.service.js";
import { sendSuccess } from "../utils/api-response.util.js";

const listNodesHandler = async (req, res, next) => {
  try {
    const { nodes, truncated, limit } = await listCanvasNodes(req.params.workspaceId, req.user.id);
    return sendSuccess(res, 200, "Canvas nodes retrieved successfully", { nodes, truncated, limit });
  } catch (error) {
    return next(error);
  }
};

const createNodeHandler = async (req, res, next) => {
  try {
    const node = await createCanvasNode(req.params.workspaceId, req.user.id, req.body);

    emitWorkspaceEvent(req.params.workspaceId, "canvas:node-created", {
      workspaceId: req.params.workspaceId,
      node,
      actorId: req.user.id,
    });

    return sendSuccess(res, 201, "Canvas node created successfully", { node });
  } catch (error) {
    return next(error);
  }
};

const updateNodeHandler = async (req, res, next) => {
  try {
    const node = await updateCanvasNode(
      req.params.workspaceId,
      req.user.id,
      req.params.nodeId,
      req.body
    );

    emitWorkspaceEvent(req.params.workspaceId, "canvas:node-updated", {
      workspaceId: req.params.workspaceId,
      node,
      actorId: req.user.id,
    });

    return sendSuccess(res, 200, "Canvas node updated successfully", { node });
  } catch (error) {
    return next(error);
  }
};

const deleteNodeHandler = async (req, res, next) => {
  try {
    await deleteCanvasNode(req.params.workspaceId, req.user.id, req.params.nodeId);
    await syncAccessChange({ type: "node", workspaceId: req.params.workspaceId, nodeId: req.params.nodeId });

    emitWorkspaceEvent(req.params.workspaceId, "canvas:node-deleted", {
      workspaceId: req.params.workspaceId,
      nodeId: req.params.nodeId,
      actorId: req.user.id,
    });

    return sendSuccess(res, 200, "Canvas node deleted successfully");
  } catch (error) {
    return next(error);
  }
};

const lockNodeHandler = async (req, res, next) => {
  try {
    const node = await lockCanvasNode(req.params.workspaceId, req.user.id, req.params.nodeId);
    await syncAccessChange({ type: "node", workspaceId: req.params.workspaceId, nodeId: req.params.nodeId });

    emitWorkspaceEvent(req.params.workspaceId, "canvas:node-locked", {
      workspaceId: req.params.workspaceId,
      node,
      actorId: req.user.id,
    });

    return sendSuccess(res, 200, "Canvas node locked successfully", { node });
  } catch (error) {
    return next(error);
  }
};

const unlockNodeHandler = async (req, res, next) => {
  try {
    const node = await unlockCanvasNode(req.params.workspaceId, req.user.id, req.params.nodeId);
    await syncAccessChange({ type: "node", workspaceId: req.params.workspaceId, nodeId: req.params.nodeId });

    emitWorkspaceEvent(req.params.workspaceId, "canvas:node-unlocked", {
      workspaceId: req.params.workspaceId,
      node,
      actorId: req.user.id,
    });

    return sendSuccess(res, 200, "Canvas node unlocked successfully", { node });
  } catch (error) {
    return next(error);
  }
};

const updateNodePermissionsHandler = async (req, res, next) => {
  try {
    const node = await updateCanvasNodePermissions(
      req.params.workspaceId,
      req.user.id,
      req.params.nodeId,
      req.body.allowedUserIds
    );
    await syncAccessChange({ type: "node", workspaceId: req.params.workspaceId, nodeId: req.params.nodeId });

    emitWorkspaceEvent(req.params.workspaceId, "canvas:node-permissions-updated", {
      workspaceId: req.params.workspaceId,
      node,
      actorId: req.user.id,
    });

    return sendSuccess(res, 200, "Canvas node permissions updated successfully", { node });
  } catch (error) {
    return next(error);
  }
};

export { listNodesHandler, createNodeHandler, updateNodeHandler, deleteNodeHandler, lockNodeHandler, unlockNodeHandler, updateNodePermissionsHandler };

export default { listNodesHandler, createNodeHandler, updateNodeHandler, deleteNodeHandler, lockNodeHandler, unlockNodeHandler, updateNodePermissionsHandler };
