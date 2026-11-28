import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { ObjectId } from "mongodb";

import { startHarness, stopHarness } from "./helpers/harness.js";
import { bearer, createWorkspace, registerUser } from "./helpers/fixtures.js";

let ctx;
before(async () => {
  ctx = await startHarness();
});
after(stopHarness);

// Walks every page of a list endpoint; returns all items and page count.
const walk = async (path, token, limit, pick) => {
  const items = [];
  let offset = 0;
  let pages = 0;
  for (;;) {
    const res = await request(ctx.app).get(path).query({ limit, offset }).set(bearer(token));
    assert.equal(res.status, 200, JSON.stringify(res.body));
    items.push(...pick(res.body));
    pages += 1;
    if (!res.body.pagination.hasMore) return { items, pages, last: res.body };
    offset = res.body.pagination.nextOffset;
  }
};

test("tasks: no duplicates or gaps across pages, even with identical sort keys", async () => {
  const owner = await registerUser(ctx.app, ctx.db);
  const workspace = await createWorkspace(ctx.app, owner.token);
  const now = new Date();
  // 1,001 tasks that all tie on order/priority/createdAt.
  await ctx.db.collection("tasks").insertMany(
    Array.from({ length: 1001 }, (_, i) => ({
      workspaceId: new ObjectId(workspace.id),
      nodeId: null,
      parentTaskId: null,
      title: `T${i}`,
      description: "",
      type: "Action",
      status: "To Do",
      assigneeId: null,
      priority: null,
      order: 0,
      metadata: {},
      createdAt: now,
      updatedAt: now,
    })),
  );

  const path = `/api/v1/workspaces/${workspace.id}/tasks`;
  const { items, pages } = await walk(path, owner.token, 250, (body) => body.data);
  assert.equal(pages, 5);
  assert.equal(items.length, 1001);
  assert.equal(new Set(items.map((t) => t.id)).size, 1001, "no duplicates");

  const capped = await request(ctx.app).get(path).query({ limit: 100000 }).set(bearer(owner.token));
  assert.equal(capped.body.pagination.limit, 500, "limit is capped");
  assert.equal(capped.body.data.length, 500);

  const defaults = await request(ctx.app).get(path).set(bearer(owner.token));
  assert.ok(Array.isArray(defaults.body.data), "data is still an array for existing clients");
  assert.equal(defaults.body.data.length, 200);
});

test("members: owner once on page 0, all members exactly once, profiles batched", async () => {
  const owner = await registerUser(ctx.app, ctx.db, { name: "Owner Person" });
  const workspace = await createWorkspace(ctx.app, owner.token);
  const users = Array.from({ length: 130 }, (_, i) => ({
    _id: new ObjectId(),
    name: `M${i}`,
    email: `m${i}-${workspace.id}@example.test`,
    password: "x",
    emailVerified: true,
    createdAt: new Date(),
  }));
  await ctx.db.collection("users").insertMany(users);
  const joinedAt = new Date();
  await ctx.db.collection("workspaceMembers").insertMany(
    users.map((user) => ({ workspaceId: new ObjectId(workspace.id), userId: user._id, role: "Viewer", joinedAt, createdAt: joinedAt })),
  );

  const { items } = await walk(`/api/v1/workspaces/${workspace.id}/members`, owner.token, 50, (body) => body.data.members);
  assert.equal(items.length, 131);
  assert.equal(items.filter((m) => m.isOwner).length, 1);
  assert.equal(items[0].isOwner, true);
  assert.equal(items[0].name, "Owner Person");
  assert.equal(new Set(items.map((m) => m.userId)).size, 131);
  assert.ok(items.slice(1).every((m) => /^M\d+$/.test(m.name)), "profiles hydrated");
});

test("workspaces: paged and capped", async () => {
  const user = await registerUser(ctx.app, ctx.db);
  for (let i = 0; i < 7; i += 1) await createWorkspace(ctx.app, user.token, `W${i}`);
  const { items, pages } = await walk("/api/v1/workspaces", user.token, 3, (body) => body.data.workspaces);
  assert.equal(pages, 3);
  assert.equal(new Set(items.map((w) => w.id)).size, 7);
  const capped = await request(ctx.app).get("/api/v1/workspaces").query({ limit: 9999 }).set(bearer(user.token));
  assert.equal(capped.body.pagination.limit, 200);
});

test("canvas nodes: projection without AI bookkeeping and a hard cap of 5,000", async () => {
  const owner = await registerUser(ctx.app, ctx.db);
  const workspace = await createWorkspace(ctx.app, owner.token);
  const now = Date.now();
  await ctx.db.collection("canvasNodes").insertMany(
    Array.from({ length: 5001 }, (_, i) => ({
      workspaceId: new ObjectId(workspace.id),
      createdById: new ObjectId(owner.user.id),
      type: "sticky",
      x: i,
      y: 0,
      data: { text: "n" },
      locked: false,
      allowedUserIds: [],
      aiClassificationJobId: "job-x",
      aiClassificationDescription: "long text the client never shows",
      createdAt: new Date(now + i),
      updatedAt: new Date(now + i),
    })),
  );

  const res = await request(ctx.app).get(`/api/v1/workspaces/${workspace.id}/canvas/nodes`).set(bearer(owner.token));
  assert.equal(res.status, 200);
  assert.equal(res.body.data.nodes.length, 5000);
  assert.equal(res.body.data.truncated, true);
  assert.equal(res.body.data.limit, 5000);
  const node = res.body.data.nodes[0];
  assert.equal("aiClassificationJobId" in node, false);
  assert.equal("aiClassificationDescription" in node, false);
  assert.deepEqual(node.data, { text: "n" });
});

test("events: cursor pages are complete and ordered, even with equal timestamps", async () => {
  const owner = await registerUser(ctx.app, ctx.db);
  const workspace = await createWorkspace(ctx.app, owner.token);
  const base = Date.now();
  // 1,203 events; groups of three share a timestamp.
  await ctx.db.collection("eventLogs").insertMany(
    Array.from({ length: 1203 }, (_, i) => ({
      workspaceId: new ObjectId(workspace.id),
      userId: new ObjectId(owner.user.id),
      eventType: "NODE_MOVED",
      nodeId: null,
      taskId: null,
      payload: { i },
      createdAt: new Date(base - Math.floor(i / 3) * 1000),
    })),
  );

  const path = `/api/v1/workspaces/${workspace.id}/events`;
  const seen = [];
  let cursor;
  for (let page = 0; page < 10; page += 1) {
    const res = await request(ctx.app).get(path).query({ limit: 500, ...(cursor ? { cursor } : {}) }).set(bearer(owner.token));
    assert.equal(res.status, 200, JSON.stringify(res.body));
    seen.push(...res.body.data.events);
    cursor = res.body.data.nextCursor;
    if (!cursor) break;
  }
  assert.equal(seen.length, 1203);
  assert.equal(new Set(seen.map((e) => e.id)).size, 1203, "no duplicates across pages");
  for (let i = 1; i < seen.length; i += 1) {
    const [a, b] = [seen[i - 1], seen[i]];
    const ordered = new Date(a.createdAt) > new Date(b.createdAt) || (a.createdAt === b.createdAt && a.id > b.id);
    assert.ok(ordered, `newest first at ${i}`);
  }
  assert.equal(seen[0].user.email, owner.email, "user populated");

  assert.equal((await request(ctx.app).get(path).query({ limit: 501 }).set(bearer(owner.token))).status, 400);
  assert.equal((await request(ctx.app).get(path).query({ cursor: "nope" }).set(bearer(owner.token))).status, 400);
});
