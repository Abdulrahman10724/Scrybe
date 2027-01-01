import { differenceInCalendarDays, format, isValid } from "date-fns";

import { TASK_PRIORITIES, TASK_STATUSES } from "./config";

// True for an event that began on a card's own buttons, or in a menu one of them
// opened (React passes those on to the card, though they are drawn elsewhere).
export const isFromCardControls = ({ target, currentTarget }) =>
  !currentTarget.contains(target) || Boolean(target.closest("[data-no-drag]"));

export const isAction = (task) => !task.type || task.type === "Action";

// Priority first, then the order people dragged the cards into.
export function sortTasks(tasks) {
  const rank = (task) => (task.priority ? TASK_PRIORITIES.indexOf(task.priority) : TASK_PRIORITIES.length);
  return [...tasks].sort((a, b) => rank(a) - rank(b) || (a.order ?? 0) - (b.order ?? 0));
}

const byNewest = (field) => (a, b) => new Date(b[field] || 0) - new Date(a[field] || 0);

// Top-level actions per status. Finished ones show the latest first.
export function groupByStatus(tasks) {
  const groups = Object.fromEntries(TASK_STATUSES.map(({ value }) => [value, []]));
  for (const task of tasks) {
    if (task.parentTaskId || !isAction(task)) continue;
    (groups[task.status] ?? groups["To Do"]).push(task);
  }
  return {
    "To Do": sortTasks(groups["To Do"]),
    "In Progress": sortTasks(groups["In Progress"]),
    Completed: groups.Completed.sort(byNewest("updatedAt")),
  };
}

export function groupSubtasks(tasks) {
  const byParent = new Map();
  for (const task of tasks) {
    if (!task.parentTaskId) continue;
    const siblings = byParent.get(task.parentTaskId);
    if (siblings) siblings.push(task);
    else byParent.set(task.parentTaskId, [task]);
  }
  return byParent;
}

// Decisions as a log: one entry per day, latest day first.
export function groupByDay(tasks) {
  const days = [];
  for (const task of [...tasks].sort(byNewest("createdAt"))) {
    const key = task.createdAt ? format(new Date(task.createdAt), "yyyy-MM-dd") : "";
    if (days.at(-1)?.key === key) days.at(-1).tasks.push(task);
    else days.push({ key, date: task.createdAt ? new Date(task.createdAt) : null, tasks: [task] });
  }
  return days;
}

export function countSubtasks(subtasksByParent, taskId) {
  const children = subtasksByParent.get(taskId) || [];
  return children.reduce((sum, child) => sum + 1 + countSubtasks(subtasksByParent, child.id), 0);
}

// The server deletes subtasks with their parent, so deleting both would fail.
export function withoutSelectedParents(selectedIds, tasks) {
  const parentOf = new Map(tasks.map((task) => [task.id, task.parentTaskId]));
  return [...selectedIds].filter((id) => {
    for (let parent = parentOf.get(id); parent; parent = parentOf.get(parent)) {
      if (selectedIds.has(parent)) return false;
    }
    return true;
  });
}

// New `order` values after dropping one card on another; only changed ones.
export function getReorderChanges(tasks, activeId, overId) {
  const from = tasks.findIndex((task) => task.id === activeId);
  const to = tasks.findIndex((task) => task.id === overId);
  if (from < 0 || to < 0 || from === to) return [];
  const next = [...tasks];
  next.splice(to, 0, ...next.splice(from, 1));
  return next.map((task, order) => ({ task, order })).filter(({ task, order }) => task.order !== order)
    .map(({ task, order }) => ({ id: task.id, order }));
}

export function getDueLabel(dueDate, { done = false, now = new Date() } = {}) {
  const date = dueDate ? new Date(dueDate) : null;
  if (!date || !isValid(date)) return null;
  const days = differenceInCalendarDays(date, now);
  if (days < 0 && !done) return { text: days === -1 ? "1 day late" : `${-days} days late`, late: true };
  if (days === 0) return { text: "Today", late: false };
  if (days === 1) return { text: "Tomorrow", late: false };
  return { text: format(date, date.getFullYear() === now.getFullYear() ? "MMM d" : "MMM d, yyyy"), late: false };
}
