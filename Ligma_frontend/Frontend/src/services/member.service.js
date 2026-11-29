import apiClient, { fetchAllPages } from "./api.service";

export const memberService = {
  listByWorkspace: (workspaceId) =>
    fetchAllPages(
      ({ offset }) => apiClient.get(`/workspaces/${workspaceId}/members`, { params: { limit: 500, offset } }),
      (first, next) => first.data.members.push(...(next.data?.members || [])),
    ),
  changeRole: (workspaceId, userId, role) =>
    apiClient.patch(`/workspaces/${workspaceId}/members/${userId}/role`, { role }),
  remove: (workspaceId, userId) =>
    apiClient.delete(`/workspaces/${workspaceId}/members/${userId}`),
  listPendingInvitations: (workspaceId) =>
    apiClient.get(`/workspaces/${workspaceId}/members/invitations/pending`),
};

export default memberService;
