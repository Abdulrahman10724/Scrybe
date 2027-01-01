import { describe, expect, it } from "vitest";

import { formatDay } from "../format";
import { splitInvitations } from "../members";
import { workspaceSchema } from "../schema";
import { getRecentWorkspaces, searchWorkspaces } from "../workspaces";

const workspaces = [
  { id: "old", title: "Archive", description: "Everything from spring", updatedAt: "2026-01-01" },
  { id: "new", title: "Launch", updatedAt: "2026-03-01" },
  { id: "never-updated", title: "Notes", createdAt: "2026-02-01" },
];

describe("getRecentWorkspaces", () => {
  it("puts the latest first and uses the creation date when nothing was updated", () => {
    expect(getRecentWorkspaces(workspaces, 2).map(({ id }) => id)).toEqual(["new", "never-updated"]);
  });

  it("leaves the list it was given alone", () => {
    getRecentWorkspaces(workspaces);
    expect(workspaces[0].id).toBe("old");
  });
});

describe("searchWorkspaces", () => {
  it("looks in titles and descriptions, whatever the case", () => {
    expect(searchWorkspaces(workspaces, " LAUNCH ").map(({ id }) => id)).toEqual(["new"]);
    expect(searchWorkspaces(workspaces, "spring").map(({ id }) => id)).toEqual(["old"]);
  });

  it("does not match across the end of a title and the start of a description", () => {
    expect(searchWorkspaces(workspaces, "archive everything")).toEqual([]);
  });

  it("returns everything for an empty search", () => {
    expect(searchWorkspaces(workspaces, "  ")).toBe(workspaces);
  });
});

describe("splitInvitations", () => {
  it("separates the ones still waiting for an answer", () => {
    const { pending, answered } = splitInvitations([{ status: "Pending" }, { status: "Accepted" }, { status: "Revoked" }]);
    expect(pending).toHaveLength(1);
    expect(answered).toHaveLength(2);
  });
});

describe("workspaceSchema", () => {
  it("trims, and allows an empty description", () => {
    expect(workspaceSchema.parse({ title: "  Launch ", description: "" })).toEqual({ title: "Launch", description: "" });
  });

  it("refuses names that are too short or too long", () => {
    expect(workspaceSchema.safeParse({ title: " a " }).success).toBe(false);
    expect(workspaceSchema.safeParse({ title: "a".repeat(121) }).success).toBe(false);
  });
});

describe("formatDay", () => {
  it("returns null for a missing or broken date", () => {
    expect(formatDay(undefined)).toBeNull();
    expect(formatDay("not a date")).toBeNull();
    expect(formatDay("2026-03-01T12:00:00")).toBe("Mar 1, 2026");
  });
});
