import { describe, expect, it } from "vitest";

import {
  countSubtasks, getDueLabel, getReorderChanges, groupByDay, groupByStatus, groupSubtasks, withoutSelectedParents,
} from "../board";
import { getTaskLinks, getTextWithoutLinks } from "../links";

const ids = (tasks) => tasks.map((task) => task.id);

describe("groupByStatus", () => {
  it("keeps top-level actions, priority first, then the dragged order", () => {
    const groups = groupByStatus([
      { id: "a", type: "Action", status: "To Do", order: 1 },
      { id: "b", type: "Action", status: "To Do", order: 0 },
      { id: "c", type: "Action", status: "To Do", order: 9, priority: "Low" },
      { id: "d", type: "Action", status: "To Do", order: 9, priority: "Urgent" },
      { id: "e", type: "Decision", status: null },
      { id: "f", type: "Action", status: "To Do", parentTaskId: "a" },
      { id: "g", status: null },
    ]);
    expect(ids(groups["To Do"])).toEqual(["d", "c", "b", "g", "a"]);
  });

  it("shows the latest finished task first", () => {
    const groups = groupByStatus([
      { id: "old", status: "Completed", updatedAt: "2027-01-01T10:00:00Z" },
      { id: "new", status: "Completed", updatedAt: "2027-01-02T10:00:00Z" },
    ]);
    expect(ids(groups.Completed)).toEqual(["new", "old"]);
  });
});

describe("subtasks", () => {
  const tasks = [{ id: "a" }, { id: "b", parentTaskId: "a" }, { id: "c", parentTaskId: "b" }, { id: "d" }];

  it("counts every level", () => {
    expect(countSubtasks(groupSubtasks(tasks), "a")).toBe(2);
    expect(countSubtasks(groupSubtasks(tasks), "d")).toBe(0);
  });

  it("does not delete a subtask separately from its parent", () => {
    expect(withoutSelectedParents(new Set(["a", "c", "d"]), tasks)).toEqual(["a", "d"]);
  });
});

describe("getReorderChanges", () => {
  const tasks = [{ id: "a", order: 0 }, { id: "b", order: 1 }, { id: "c", order: 2 }];

  it("returns only the cards whose place changed", () => {
    expect(getReorderChanges(tasks, "c", "b")).toEqual([{ id: "c", order: 1 }, { id: "b", order: 2 }]);
    expect(getReorderChanges(tasks, "a", "a")).toEqual([]);
    expect(getReorderChanges(tasks, "a", "gone")).toEqual([]);
  });
});

it("groups decisions by day, latest first", () => {
  const days = groupByDay([
    { id: "a", createdAt: "2027-01-01T12:00:00" },
    { id: "b", createdAt: "2027-01-03T12:00:00" },
    { id: "c", createdAt: "2027-01-01T13:00:00" },
  ]);
  expect(days.map((day) => ids(day.tasks))).toEqual([["b"], ["c", "a"]]);
});

describe("getDueLabel", () => {
  const now = new Date(2027, 0, 10, 15);
  const label = (day, done) => getDueLabel(new Date(2027, 0, day).toISOString(), { now, done });

  it("says how late an open task is", () => {
    expect(label(9)).toEqual({ text: "1 day late", late: true });
    expect(label(7)).toEqual({ text: "3 days late", late: true });
    expect(label(7, true)).toEqual({ text: "Jan 7", late: false });
  });

  it("names near days and ignores bad dates", () => {
    expect(label(10).text).toBe("Today");
    expect(label(11).text).toBe("Tomorrow");
    expect(label(20).text).toBe("Jan 20");
    expect(getDueLabel("nonsense")).toBeNull();
    expect(getDueLabel(null)).toBeNull();
  });
});

describe("task links", () => {
  it("merges links from the text and the server without repeats", () => {
    const links = getTaskLinks({
      title: "Read https://www.example.com/docs/ first",
      description: "and www.test.org",
      metadata: { references: ["example.com/docs", "https://other.io"] },
    });
    expect(links.map(({ host, path }) => host + path)).toEqual(["example.com/docs", "test.org", "other.io"]);
  });

  it("only ever links to http addresses", () => {
    const [link] = getTaskLinks({ metadata: { references: ["javascript:alert(1)"] } });
    expect(link.href.startsWith("https://")).toBe(true);
  });

  it("keeps the words around a link", () => {
    expect(getTextWithoutLinks("Read https://a.com/b first")).toBe("Read first");
  });
});
