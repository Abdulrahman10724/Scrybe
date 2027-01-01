import { describe, expect, it } from "vitest";

import { describeEvent } from "../describe";
import { buildLog, countLog, filterLog, findGap, findTopIndex, groupLogByDay } from "../log";
import { fitView, isInView } from "../view";
import { getTapeMarks, indexToPercent, pickFlags } from "../tape";

const user = { name: "Ayesha", email: "a@example.test" };
const event = (id, eventType, payload = {}, extra = {}) => ({
  id, eventType, payload, user, nodeId: "n1", createdAt: "2027-01-01T10:00:00.000Z", ...extra,
});
const created = event("e0", "NODE_CREATED", { snapshot: { id: "n1", type: "sticky", data: { text: "New note", fill: "#FFD84A" } } });
const written = event("e1", "NODE_UPDATED", { previousData: { text: "New note" }, nextData: { text: "Book the room", fill: "#9CCBEA" } });
const moved = event("e2", "NODE_MOVED", {});
const removed = event("e3", "TASK_DELETED", { snapshot: { title: "Print posters" } }, { nodeId: null, taskId: "t1" });
const all = [created, written, moved, removed];
const build = (options) => buildLog({ events: [], topIndex: null, windowEvents: all, windowStart: 0, baseState: null, ...options });

describe("describeEvent", () => {
  it("names a new note without its placeholder text", () => {
    expect(describeEvent(created)).toMatchObject({ action: "added a note", quote: "" });
  });
  it("shows old and new text", () => {
    const rewrite = event("x", "NODE_UPDATED", { previousData: { text: "Old" }, nextData: { text: "New" } });
    expect(describeEvent(rewrite, { type: "sticky" })).toMatchObject({ action: "rewrote a note", quote: "New", detail: 'It said "Old"' });
  });
  it("names colours", () => {
    const paint = event("x", "NODE_UPDATED", { previousData: { fill: "#FFD84A" }, nextData: { fill: "#9CCBEA" } });
    expect(describeEvent(paint, { type: "sticky" })).toMatchObject({ action: "changed the colour of a note", detail: "yellow to blue" });
  });
  it("lists the task fields that changed", () => {
    const update = event("x", "TASK_UPDATED", {
      previousFields: { status: "To Do", priority: null, title: "Same" }, nextFields: { status: "Completed", priority: "High", title: "Same" },
    });
    expect(describeEvent(update)).toMatchObject({ action: "finished a task", quote: "Same", detail: "Now Done, High priority" });
  });
  it("survives an empty payload", () => {
    for (const type of ["NODE_UPDATED", "NODE_RESIZED", "NODE_PERMISSION_CHANGED", "TASK_UPDATED", "TASK_DELETED", "ODD"]) {
      expect(describeEvent({ eventType: type, payload: null }).action).toBeTruthy();
    }
  });
});

describe("log", () => {
  it("is newest first and remembers what a moved note says", () => {
    const log = build();
    expect(log.map((entry) => entry.index)).toEqual([3, 2, 1, 0]);
    expect(log[1]).toMatchObject({ action: "moved a note", quote: "Book the room" });
  });
  it("lines up log pages with the replay window", () => {
    const newestFirst = [...all].reverse();
    expect(findTopIndex(newestFirst, all.slice(0, 3), 0)).toBe(3);
    expect(findTopIndex(newestFirst, [], 0)).toBeNull();
  });
  it("joins both lists without repeats and finds the gap", () => {
    const log = build({ events: [removed], topIndex: 9, windowEvents: [created, written] });
    expect(log.map((entry) => entry.index)).toEqual([9, 1, 0]);
    expect(findGap(log)).toEqual({ afterIndex: 9, missing: 7 });
    expect(findGap(build())).toBeNull();
  });
  it("filters by kind and words", () => {
    expect(filterLog(build(), { filter: "deletes", query: "" })).toHaveLength(1);
    expect(filterLog(build(), { filter: "all", query: "book" })).toHaveLength(2);
    expect(filterLog(build(), { filter: "tasks", query: "book" })).toHaveLength(0);
  });
  it("counts and groups", () => {
    expect(countLog(build())).toEqual({ total: 4, people: 1, canvas: 3, tasks: 1 });
    expect(groupLogByDay(build())).toHaveLength(1);
  });
});

describe("tape", () => {
  it("maps events to the tape", () => {
    expect(indexToPercent(-1, 4)).toBe(0);
    expect(indexToPercent(3, 4)).toBe(100);
    expect(indexToPercent(0, 0)).toBe(0);
  });
  it("prints a readable number of marks", () => {
    for (const total of [1, 7, 86, 1730, 250000]) {
      const marks = getTapeMarks(total);
      expect(marks.filter((mark) => mark.label).length).toBeLessThanOrEqual(11);
      expect(marks.length).toBeLessThan(70);
    }
    expect(getTapeMarks(0)).toEqual([]);
  });
  it("flags written notes, not too close together", () => {
    expect(pickFlags(build(), 4)).toMatchObject([{ index: 1, text: "Book the room", fill: "#9CCBEA" }]);
    expect(pickFlags(build(), 4, 200)).toHaveLength(1);
  });
});

describe("view", () => {
  const size = { width: 1000, height: 600 };
  const inset = { top: 100, bottom: 200 };
  const note = (x, y) => ({ id: `${x}`, type: "sticky", x, y, data: { width: 200, height: 160 } });
  it("fits everything between the clock and the tape", () => {
    const nodes = [note(0, 0), note(3000, 1500), { id: "a", type: "arrow", x: 0, y: 0, data: { dx: -500, dy: 40 } }];
    const view = fitView(nodes, size, inset);
    expect(isInView(nodes, view, size, inset)).toBe(true);
    expect(-500 * view.scale + view.x).toBeGreaterThan(0);
  });
  it("notices a note outside the view", () => {
    const view = fitView([note(0, 0)], size, inset);
    expect(isInView([note(5000, 0)], view, size, inset)).toBe(false);
  });
  it("never enlarges and accepts an empty desk", () => {
    expect(fitView([note(0, 0)], size, inset).scale).toBe(1);
    expect(fitView([], size, inset)).toEqual({ x: 500, y: 250, scale: 1 });
    expect(isInView([], { x: 0, y: 0, scale: 1 }, size, inset)).toBe(true);
  });
});
