// Production databases can hold an index under the same name with other
// options (here: tasks { workspaceId: 1, nodeId: 1 } created as sparse).
// Startup must keep it and boot, not crash with IndexKeySpecsConflict.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

import { startHarness, stopHarness } from "./helpers/harness.js";

let ctx;
let ensureAllIndexes;
let createIndexSafe;
before(async () => {
  ctx = await startHarness();
  // After the harness has set the environment the config module reads.
  ({ ensureAllIndexes } = await import("../src/models/indexes.js"));
  ({ createIndexSafe } = await import("../src/models/index-util.js"));
});
after(stopHarness);

test("startup keeps an existing index that differs only in options", async () => {
  const tasks = ctx.db.collection("tasks");
  await tasks.dropIndex("workspaceId_1_nodeId_1").catch(() => {});
  await tasks.createIndex({ workspaceId: 1, nodeId: 1 }, { sparse: true });

  await ensureAllIndexes(); // used to throw: "An existing index has the same name..."

  const index = (await tasks.indexes()).find((i) => i.name === "workspaceId_1_nodeId_1");
  assert.equal(index.sparse, true, "the existing index is kept as it was");
  // The other task indexes were still created.
  const names = (await tasks.indexes()).map((i) => i.name);
  assert.ok(names.includes("workspaceId_1_status_1_createdAt_-1"));
  assert.ok(names.includes("workspaceId_1_assigneeId_1"));
});

test("other index errors still fail", async () => {
  const fake = {
    collectionName: "x",
    createIndex: async () => {
      throw Object.assign(new Error("not authorized"), { code: 13 });
    },
  };
  await assert.rejects(createIndexSafe(fake, { a: 1 }), /not authorized/);
});
