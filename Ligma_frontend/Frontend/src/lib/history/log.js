import { format } from "date-fns";

import { describeEvent, getNextNodeText, getNodeItem, getTaskItem } from "./describe";

export const EVENT_FILTERS = [
  { value: "all", label: "Everything", matches: () => true },
  { value: "canvas", label: "Canvas", matches: (type) => type.startsWith("NODE_") },
  { value: "tasks", label: "Tasks", matches: (type) => type.startsWith("TASK_") },
  { value: "locks", label: "Locks", matches: (type) => type === "NODE_LOCKED" || type === "NODE_UNLOCKED" },
  { value: "permissions", label: "Permissions", matches: (type) => type === "NODE_PERMISSION_CHANGED" },
  { value: "deletes", label: "Deleted", matches: (type) => type.endsWith("_DELETED") },
];

// Where the newest event of the log (newest first) sits in the whole history.
// Both lists end at the same place, so one event found in both is enough.
export function findTopIndex(events, windowEvents, windowStart) {
  const positions = new Map(windowEvents.map((event, i) => [event.id, windowStart + i]));
  const offset = events.findIndex((event) => positions.has(event.id));
  return offset < 0 ? null : positions.get(events[offset].id) + offset;
}

function rememberItem(items, event) {
  const { payload = {}, nodeId, taskId, eventType } = event;
  if (eventType === "NODE_CREATED") items.set(nodeId, getNodeItem(payload.snapshot));
  else if (eventType === "TASK_CREATED") items.set(taskId, getTaskItem(payload.snapshot));
  else if (eventType === "TASK_UPDATED" && payload.nextFields?.title) items.set(taskId, getTaskItem(payload.nextFields));
  else if (eventType === "NODE_UPDATED") {
    const item = items.get(nodeId) || {};
    items.set(nodeId, { ...item, text: getNextNodeText(payload.nextData, item.text) });
  }
}

// The log on the page: the pages loaded so far plus the events the replay has
// in memory, newest first, each with its place in the whole history.
export function buildLog({ events, topIndex, windowEvents, windowStart, baseState }) {
  const byIndex = new Map();
  if (topIndex !== null) events.forEach((event, i) => byIndex.set(topIndex - i, event));
  windowEvents.forEach((event, i) => byIndex.set(windowStart + i, event));

  const items = new Map();
  for (const node of Object.values(baseState?.nodes || {})) items.set(node.id, getNodeItem(node));
  for (const task of Object.values(baseState?.tasks || {})) items.set(task.id, getTaskItem(task));

  return [...byIndex]
    .sort(([a], [b]) => a - b)
    .map(([index, event]) => {
      const entry = { index, event, ...describeEvent(event, items.get(event.taskId || event.nodeId)) };
      rememberItem(items, event);
      return entry;
    })
    .reverse();
}

// Everything people typed that an event holds, such as a task's description.
const getWords = (value) =>
  value && typeof value === "object" ? Object.values(value).map(getWords).join(" ") : typeof value === "string" ? value : "";

export function filterLog(entries, { filter, query }) {
  const { matches } = EVENT_FILTERS.find(({ value }) => value === filter) || EVENT_FILTERS[0];
  const words = query.trim().toLowerCase();
  return entries.filter(({ event, action, quote, detail }) => {
    if (!matches(event.eventType || "")) return false;
    if (!words) return true;
    return `${event.user?.name} ${event.user?.email} ${action} ${quote} ${detail} ${getWords(event.payload)}`.toLowerCase().includes(words);
  });
}

// One group per day, latest day first.
export function groupLogByDay(entries) {
  const days = [];
  for (const entry of entries) {
    const date = new Date(entry.event.createdAt);
    const key = format(date, "yyyy-MM-dd");
    if (days.at(-1)?.key !== key) days.push({ key, date, entries: [] });
    days.at(-1).entries.push(entry);
  }
  return days;
}

// Events between two loaded stretches of the log, or before the first one.
export function findGap(entries) {
  for (let i = 1; i < entries.length; i += 1) {
    const missing = entries[i - 1].index - entries[i].index - 1;
    if (missing > 0) return { afterIndex: entries[i - 1].index, missing };
  }
  const last = entries.at(-1);
  return last?.index > 0 ? { afterIndex: last.index, missing: last.index } : null;
}

export function countLog(entries) {
  const people = new Set();
  let canvas = 0;
  let tasks = 0;
  for (const { event } of entries) {
    if (event.user?.email) people.add(event.user.email);
    if (event.eventType?.startsWith("NODE_")) canvas += 1;
    if (event.eventType?.startsWith("TASK_")) tasks += 1;
  }
  return { total: entries.length, people: people.size, canvas, tasks };
}
