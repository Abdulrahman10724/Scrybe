import apiClient, { fetchAllPages } from "./api.service";

const base = (wid) => `/workspaces/${wid}/tasks`;

const taskService = {
  list: (wid, { signal } = {}) =>
    fetchAllPages(
      ({ offset }) => apiClient.get(base(wid), { params: { limit: 500, offset }, signal }),
      (first, next) => first.data.push(...(next.data || [])),
    ),
  create: (wid, data) => apiClient.post(base(wid), data),
  update: (wid, tid, data) => apiClient.put(`${base(wid)}/${tid}`, data),
  patchStatus: (wid, tid, status) =>
    apiClient.patch(`${base(wid)}/${tid}/status`, { status }),
  remove: (wid, tid) => apiClient.delete(`${base(wid)}/${tid}`),
};

export default taskService;
