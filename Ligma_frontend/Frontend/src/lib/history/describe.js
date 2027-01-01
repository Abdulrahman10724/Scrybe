import { format, isValid } from "date-fns";

import { isPlaceholderText } from "@/lib/canvas/note-paper";
import { isTransparentFill } from "@/lib/canvas/ink";
import { TASK_STATUSES } from "@/lib/tasks/config";

const NODE_NAMES = {
  sticky: "note",
  rectangle: "rectangle",
  ellipse: "circle",
  circle: "circle",
  diamond: "diamond",
  triangle: "triangle",
  line: "line",
  text: "text",
  arrow: "arrow",
};
const getNodeName = (type) => NODE_NAMES[String(type).toLowerCase()] || "item";
const withArticle = (word) => (word === "text" ? "some text" : `${/^[aeiou]/.test(word) ? "an" : "a"} ${word}`);

const COLOR_NAMES = {
  "#ffd84a": "yellow", "#fef3c7": "yellow", "#feca57": "yellow", "#ffec99": "light yellow",
  "#ff9a83": "coral", "#fce7f3": "pink", "#eebefa": "purple", "#a855f7": "purple", "#e3b7e8": "purple",
  "#9ccbea": "blue", "#dbeafe": "blue", "#3b82f6": "blue", "#1971c2": "blue", "#a5d8ff": "light blue", "#124e82": "blue",
  "#c9e59b": "green", "#d1fae5": "green", "#22c55e": "green", "#2f9e44": "green", "#b2f2bb": "light green", "#1b5e34": "green",
  "#ffb868": "orange", "#ffedd5": "orange", "#f08c00": "orange", "#6b3e00": "brown",
  "#ef4444": "red", "#e03131": "red", "#ffc9c9": "light red", "#a3261b": "red",
  "#000000": "black", "#18181b": "black", "#14211e": "black", "#1e1e1e": "black", "#ffffff": "white", "#fdfdfb": "white",
};
const getColorName = (value) => {
  if (!value || isTransparentFill(value)) return "none";
  return COLOR_NAMES[String(value).toLowerCase()] || String(value);
};
const COLOR_FIELDS = { fill: "colour", stroke: "line colour", color: "colour", textColor: "text colour" };

const getText = (data) => {
  const text = String(data?.text || data?.label || "").trim();
  return isPlaceholderText(text) ? "" : text;
};
const getStatusName = (value) => TASK_STATUSES.find((status) => status.value === value)?.label || value;
const formatDay = (value) => {
  const date = new Date(value);
  return value && isValid(date) ? format(date, "MMM d") : null;
};
const isSame = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

const TASK_CHANGES = {
  title: ({ previous }) => (previous ? `It said "${previous}"` : "New title"),
  status: ({ next }) => `Now ${getStatusName(next)}`,
  type: ({ next }) => `Now ${withArticle(String(next).toLowerCase()).replace("an information", "information")}`,
  priority: ({ next }) => (next ? `${next} priority` : "No priority"),
  dueDate: ({ next }) => (formatDay(next) ? `Due ${formatDay(next)}` : "No due date"),
  assigneeId: ({ next }) => (next ? "New person on it" : "Nobody on it"),
  description: ({ next }) => (next ? "New description" : "Description removed"),
  parentTaskId: ({ next }) => (next ? "Now a subtask" : "No longer a subtask"),
  order: () => "Moved in the list",
};

function describeNodeUpdate(payload, name) {
  const previous = payload.previousData || {};
  const next = payload.nextData || {};
  // The payload holds the node's whole data: keep what really changed.
  const changed = Object.keys(next).filter((key) => !isSame(previous[key], next[key]));

  const textKey = changed.find((key) => key === "text" || key === "label");
  if (textKey) {
    const before = getText({ text: previous[textKey] });
    const after = getText({ text: next[textKey] });
    if (!before && after) return { action: `wrote on ${withArticle(name)}`, quote: after };
    if (!after) return { action: `cleared ${withArticle(name)}`, detail: before ? `It said "${before}"` : "" };
    return { action: `rewrote ${withArticle(name)}`, quote: after, detail: `It said "${before}"` };
  }
  const colorKey = changed.find((key) => COLOR_FIELDS[key]);
  if (colorKey) {
    return {
      action: `changed the ${COLOR_FIELDS[colorKey]} of ${withArticle(name)}`,
      detail: `${getColorName(previous[colorKey])} to ${getColorName(next[colorKey])}`,
      colors: [previous[colorKey], next[colorKey]],
    };
  }
  return { action: `changed the look of ${withArticle(name)}` };
}

function describeResize(payload, name) {
  const previous = payload.previousData || {};
  const next = payload.nextData || {};
  const sizes = [["width", "Width"], ["height", "Height"], ["radius", "Radius"]]
    .filter(([key]) => next[key] !== undefined && !isSame(previous[key], next[key]))
    .map(([key, label]) => `${label} ${previous[key] === undefined ? "" : `${Math.round(previous[key])} to `}${Math.round(next[key])}`);
  return { action: `resized ${withArticle(name)}`, detail: sizes.join(", ") };
}

function describeTaskUpdate(payload) {
  const previous = payload.previousFields || {};
  const next = payload.nextFields || {};
  const details = Object.keys(next)
    .filter((key) => TASK_CHANGES[key] && !isSame(previous[key], next[key]))
    .map((key) => TASK_CHANGES[key]({ previous: previous[key], next: next[key] }));
  const action = next.status === "Completed" && previous.status !== "Completed" ? "finished a task" : "changed a task";
  return { action, detail: details.join(", ") };
}

// What someone did, in words that follow their name. `item` is what is known
// about the note or task from earlier events: { type, text }.
// Returns { action, quote, detail, colors }.
export function describeEvent(event, item = {}) {
  const payload = event.payload || {};
  const name = getNodeName(payload.snapshot?.type || payload.type || item.type);
  const quote = getText(payload.snapshot?.data) || item.text || "";

  switch (event.eventType) {
    case "NODE_CREATED":
      return { action: `added ${withArticle(name)}`, quote: getText(payload.snapshot?.data) };
    case "NODE_UPDATED":
      return { quote, ...describeNodeUpdate(payload, name) };
    case "NODE_MOVED":
      return { action: `moved ${withArticle(name)}`, quote };
    case "NODE_RESIZED":
      return { quote, ...describeResize(payload, name) };
    case "NODE_DELETED":
      return { action: `deleted ${withArticle(name)}`, quote };
    case "NODE_LOCKED":
      return { action: `locked ${withArticle(name)}`, quote };
    case "NODE_UNLOCKED":
      return { action: `unlocked ${withArticle(name)}`, quote };
    case "NODE_PERMISSION_CHANGED": {
      const count = payload.nextAllowedUserIds?.length || 0;
      return {
        action: `changed who can edit ${withArticle(name)}`,
        quote,
        detail: count ? `Only ${count} ${count === 1 ? "person" : "people"} and the lead` : "Everyone who can edit the desk",
      };
    }
    case "TASK_CREATED":
      return {
        action: payload.snapshot?.parentTaskId ? "added a subtask" : "added a task",
        quote: payload.snapshot?.title || "",
        detail: payload.snapshot?.type && payload.snapshot.type !== "Action" ? payload.snapshot.type : "",
      };
    case "TASK_UPDATED":
      return { ...describeTaskUpdate(payload), quote: payload.nextFields?.title || item.text || "" };
    case "TASK_DELETED":
      return { action: "deleted a task", quote: payload.snapshot?.title || item.text || "" };
    default:
      return { action: "changed something", quote: "" };
  }
}

// What the log remembers about a note or task while it walks through events.
export const getNodeItem = (node) => ({ type: node?.type, text: getText(node?.data) });
export const getTaskItem = (task) => ({ type: "task", text: task?.title || "" });
export const getNextNodeText = (data, current) =>
  data && ("text" in data || "label" in data) ? getText(data) : current;
