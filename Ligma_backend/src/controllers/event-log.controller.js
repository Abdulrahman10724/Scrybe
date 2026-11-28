import { ObjectId } from "mongodb";

import { listEventPage, sanitizeEventLog } from "../models/event-log.model.js";
import { getWorkspace } from "../services/workspace.service.js";
import { getCollection } from "../config/db.config.js";
import { sendSuccess } from "../utils/api-response.util.js";
import { getReplayWindow } from "../services/replay-snapshot.service.js";

// Adds { user: { name, email, avatarUrl } } to events with one $in query.
const withUsers = async (events) => {
  const userIds = [...new Set(events.map((event) => event.userId).filter(Boolean))];
  const users = userIds.length
    ? await getCollection("users")
        .find({ _id: { $in: userIds.map((id) => new ObjectId(id)) } }, { projection: { name: 1, email: 1, avatarUrl: 1 } })
        .toArray()
    : [];
  const byId = new Map(
    users.map((user) => [user._id.toString(), { id: user._id.toString(), name: user.name, email: user.email, avatarUrl: user.avatarUrl || null }]),
  );
  return events.map((event) => ({ ...event, user: byId.get(event.userId) || { name: "Unknown User", email: "" } }));
};

// GET /workspaces/:id/events?limit=100&cursor=<nextCursor>
// Newest first; pass the previous response's nextCursor for the next page.
export const getWorkspaceEventsHandler = async (req, res, next) => {
  try {
    const { workspaceId } = req.params;
    const limit = req.query.limit ? Number(req.query.limit) : 100;

    await getWorkspace(workspaceId, req.user.id); // 404/403 when not a member

    const page = await listEventPage(workspaceId, { limit, cursor: req.query.cursor, direction: "desc" });
    const events = await withUsers(page.events.map(sanitizeEventLog));
    return sendSuccess(res, 200, "Workspace events retrieved successfully", { events, nextCursor: page.nextCursor });
  } catch (error) {
    return next(error);
  }
};

// GET /workspaces/:id/replay/window — see getReplayWindow().
export const getReplayWindowHandler = async (req, res, next) => {
  try {
    const { workspaceId } = req.params;
    await getWorkspace(workspaceId, req.user.id);
    const window = await getReplayWindow(workspaceId, {
      at: req.query.at !== undefined ? Number(req.query.at) : -1,
      after: req.query.after || null,
      from: req.query.from !== undefined ? Number(req.query.from) : 0,
      limit: req.query.limit ? Number(req.query.limit) : 500,
    });
    window.events = await withUsers(window.events);
    return sendSuccess(res, 200, "Replay window retrieved successfully", window);
  } catch (error) {
    return next(error);
  }
};

export { withUsers };

export default {
  getWorkspaceEventsHandler,
};
