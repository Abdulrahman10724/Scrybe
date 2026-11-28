import apiClient from "./api.service";

export const eventService = {
  // Newest first. Pass the previous page's nextCursor to continue.
  getEvents: (workspaceId, { limit = 50, cursor = null, signal } = {}) =>
    apiClient.get(`/workspaces/${workspaceId}/events`, {
      params: { limit, ...(cursor ? { cursor } : {}) },
      signal,
    }),
};

export default eventService;
