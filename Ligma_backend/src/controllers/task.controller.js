import { sendSuccess, sendError } from "../utils/api-response.util.js";
import * as taskService from "../services/task.service.js";
import { createTaskSchema, updateTaskSchema, statusSchema } from "../validation/task.validation.js";

// First validation message as plain text instead of Zod's JSON dump.
const sendTaskError = (res, err) => {
  if (err?.issues) {
    const errors = err.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message }));
    return sendError(res, 400, errors[0]?.message || "Invalid request", errors);
  }
  return sendError(res, err.statusCode || 500, err.statusCode ? err.message : "Server error");
};

const listTasks = async (req, res) => {
  try {
    const { workspaceId } = req.params;
    const { tasks, pagination } = await taskService.listTasks(workspaceId, req.user.id, req.query);
    // data stays an array (existing clients); paging info is top-level.
    return sendSuccess(res, 200, "Tasks fetched", tasks, { pagination });
  } catch (err) {
    return sendTaskError(res, err);
  }
};

const createTask = async (req, res) => {
  try {
    const { workspaceId } = req.params;
    const parsed = createTaskSchema.parse(req.body);
    const created = await taskService.createTaskForNode(workspaceId, parsed.nodeId || null, parsed, req.user.id);
    return sendSuccess(res, 201, "Task created", created);
  } catch (err) {
    return sendTaskError(res, err);
  }
};

const updateTask = async (req, res) => {
  try {
    const { workspaceId, taskId } = req.params;
    const parsed = updateTaskSchema.parse(req.body);
    const updated = await taskService.updateTaskById(workspaceId, taskId, parsed, req.user.id);
    return sendSuccess(res, 200, "Task updated", updated);
  } catch (err) {
    return sendTaskError(res, err);
  }
};

const updateStatus = async (req, res) => {
  try {
    const { workspaceId, taskId } = req.params;
    const { status } = statusSchema.parse(req.body);
    const updated = await taskService.updateTaskById(workspaceId, taskId, { status }, req.user.id);
    return sendSuccess(res, 200, "Status updated", updated);
  } catch (err) {
    return sendTaskError(res, err);
  }
};
const deleteTask = async (req, res) => {
  try {
    const { workspaceId, taskId } = req.params;
    // Use removeTaskById so manual tasks (nodeId=null) are permanently deleted.
    // removeTaskForNode(nodeId) silently skips tasks where nodeId is null.
    await taskService.removeTaskById(workspaceId, taskId, req.user.id);
    return sendSuccess(res, 200, "Task deleted");
  } catch (err) {
    return sendTaskError(res, err);
  }
};

export { listTasks, createTask, updateTask, updateStatus, deleteTask };

export default { listTasks, createTask, updateTask, updateStatus, deleteTask };
