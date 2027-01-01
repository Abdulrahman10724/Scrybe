// Server calls of the replay on the History page.
import apiClient from "../services/api.service";

/**
 * One replay window: GET /workspaces/:id/replay/window.
 *   { at: N }                 nearest snapshot at/before N + the events after it
 *   { after: cursor, from }   the events after a cursor (continue forward)
 * Returns { total, startIndex, baseState, events, nextCursor }.
 */
export const fetchReplayWindow = async (workspaceId, { at, after, from, limit = 500 } = {}) => {
  const params = after ? { after, from, limit } : { at: at ?? -1, limit };
  const response = await apiClient.get(`/workspaces/${workspaceId}/replay/window`, { params });
  return response?.data;
};
