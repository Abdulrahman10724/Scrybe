import { z } from "zod";

import { TASK_TYPES } from "../utils/task-categories.util.js";


const idParamsSchema = z.object({
  params: z.object({
    workspaceId: z.string().regex(/^[a-f0-9]{24}$/i, "Workspace ID is invalid"),
    taskId: z.string().regex(/^[a-f0-9]{24}$/i, "Task ID is invalid").optional(),
  }),
});


const TASK_STATUSES = ["To Do", "In Progress", "Completed"];
const optionalId = (message) => z.string().regex(/^[a-f0-9]{24}$/i, message).optional().nullable();

const taskFields = {
  title: z.string().trim().min(1, "Title is required").max(500, "Title must be 500 characters or less"),
  description: z.string().max(5000, "Description must be 5000 characters or less").optional(),
  assigneeId: optionalId("Assignee is invalid"),
  dueDate: z
    .string()
    .refine((value) => !Number.isNaN(Date.parse(value)), "Due date is invalid")
    .optional()
    .nullable(),
  priority: z.enum(["Low", "Medium", "High", "Urgent"]).optional().nullable(),
  parentTaskId: optionalId("Parent task is invalid"),
  type: z.enum(TASK_TYPES).optional(),
  status: z.enum(TASK_STATUSES).optional().nullable(),
  order: z.number().optional(), // ponytail: for manual sort persistence
};

const createTaskSchema = z.object({ ...taskFields, type: z.enum(TASK_TYPES).optional().default("Action") });

// No default type here: an update that leaves the type out must not change it.
const updateTaskSchema = z.object(taskFields).partial();

const statusSchema = z.object({ status: z.enum(TASK_STATUSES) });

export { createTaskSchema, updateTaskSchema, statusSchema, idParamsSchema };
export default { createTaskSchema, updateTaskSchema, statusSchema, idParamsSchema };