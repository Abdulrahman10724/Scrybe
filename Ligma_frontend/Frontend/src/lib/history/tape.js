const STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000];

// How far along the tape an event is, 0 to 100. -1 is before the first one.
export const indexToPercent = (index, total) => (total > 0 ? Math.min(100, Math.max(0, ((index + 1) / total) * 100)) : 0);

// Printed marks on the tape: a number every `step` events, short lines between.
export function getTapeMarks(total, maxLabels = 10) {
  const step = STEPS.find((size) => total / size <= maxLabels) || Math.ceil(total / maxLabels);
  const minor = Math.max(1, step / 5);
  const marks = [];
  for (let count = 0; count <= total; count += minor) {
    const isLabel = count % step === 0;
    marks.push({ count, percent: (count / total) * 100, label: isLabel && count < total ? String(count) : null });
  }
  return total > 0 ? marks : [];
}

const WRITING_EVENTS = new Set(["NODE_CREATED", "NODE_UPDATED", "TASK_CREATED"]);
const getFill = ({ eventType, payload }) =>
  eventType === "TASK_CREATED" ? "#FDFDFB" : (payload?.nextData || payload?.snapshot?.data)?.fill;

// Flags over the tape where a note or a task was written. Neighbours too close
// to read are left out.
export function pickFlags(entries, total, minGap = 12) {
  const flags = [];
  for (const { index, event, quote } of [...entries].reverse()) {
    if (!WRITING_EVENTS.has(event.eventType) || !quote) continue;
    const percent = indexToPercent(index, total);
    if (flags.length && percent - flags.at(-1).percent < minGap) continue;
    flags.push({ index, percent, text: quote, fill: getFill(event) });
  }
  return flags;
}

export const getEventKind = (eventType = "") => {
  if (eventType.endsWith("_DELETED")) return "delete";
  return eventType.startsWith("TASK_") ? "task" : "canvas";
};
