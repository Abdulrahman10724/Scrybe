const getTime = (workspace) => new Date(workspace.updatedAt || workspace.createdAt || 0).getTime();

export const RECENT_COUNT = 3;

export function getRecentWorkspaces(workspaces, count = RECENT_COUNT) {
  return [...workspaces].sort((a, b) => getTime(b) - getTime(a)).slice(0, count);
}

export function searchWorkspaces(workspaces, query) {
  const wanted = query.trim().toLowerCase();
  if (!wanted) return workspaces;
  return workspaces.filter(({ title, description }) => `${title || ""}\n${description || ""}`.toLowerCase().includes(wanted));
}
