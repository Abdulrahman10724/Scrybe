import { test, before, after, mock } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import IORedis from "ioredis";

import { TEST_REDIS_URL, redisAvailable, startHarness, startSecondInstance, stopHarness } from "./helpers/harness.js";
import { addMember, bearer, connectSocket, createWorkspace, emitAck, registerUser, waitForEvent } from "./helpers/fixtures.js";

let ctx;
let hasRedis = false;
let instanceB;

before(async () => {
  hasRedis = await redisAvailable();
  ctx = await startHarness({ redis: hasRedis });
  if (hasRedis) instanceB = await startSecondInstance();
});
after(async () => {
  await instanceB?.stop();
  await stopHarness();
});

const setup = async ({ baseUrlB } = {}) => {
  const alice = await registerUser(ctx.app, ctx.db, { name: "Alice" });
  const bob = await registerUser(ctx.app, ctx.db, { name: "Bob" });
  const workspace = await createWorkspace(ctx.app, alice.token);
  await addMember(ctx.db, workspace.id, bob.user.id, "Contributor");
  const node = await request(ctx.app)
    .post(`/api/v1/workspaces/${workspace.id}/canvas/nodes`)
    .set(bearer(alice.token))
    .send({ type: "sticky", x: 0, y: 0, data: { text: "Draft" } });
  const a = await connectSocket(alice.token);
  const b = await connectSocket(bob.token, baseUrlB);
  for (const socket of [a, b]) await emitAck(socket, "workspace:join", { workspaceId: workspace.id });
  return { alice, bob, workspace, nodeId: node.body.data.node.id, a, b };
};

test("one editor at a time: others see who is editing and are refused", async (t) => {
  const s = await setup();
  t.after(() => [s.a, s.b].forEach((socket) => socket.close()));
  const payload = { workspaceId: s.workspace.id, nodeId: s.nodeId };

  const seen = waitForEvent(s.b, "canvas:editing", 1000);
  assert.equal((await emitAck(s.a, "canvas:editing", payload)).ok, true);
  const editing = await seen;
  assert.equal(editing.name, "Alice");
  assert.equal(editing.nodeId, s.nodeId);

  const refused = await emitAck(s.b, "canvas:editing", payload);
  assert.equal(refused.ok, false);
  assert.equal(refused.holder.name, "Alice");

  // Heartbeat by the holder keeps it.
  assert.equal((await emitAck(s.a, "canvas:editing", payload)).ok, true);

  const stopped = waitForEvent(s.b, "canvas:editing-stopped", 1000);
  s.a.emit("canvas:editing-stop", payload);
  assert.deepEqual(await stopped, { workspaceId: s.workspace.id, nodeId: s.nodeId, userId: s.alice.user.id });
  assert.equal((await emitAck(s.b, "canvas:editing", payload)).ok, true, "free after blur");
});

test("closing the tab releases the lock immediately; joiners get the current locks", async (t) => {
  const s = await setup();
  t.after(() => [s.a, s.b].forEach((socket) => socket.close()));
  const payload = { workspaceId: s.workspace.id, nodeId: s.nodeId };
  assert.equal((await emitAck(s.a, "canvas:editing", payload)).ok, true);

  const late = await connectSocket(s.bob.token);
  t.after(() => late.close());
  const state = waitForEvent(late, "canvas:editing-state", 1000);
  await emitAck(late, "workspace:join", { workspaceId: s.workspace.id });
  const { locks } = await state;
  assert.deepEqual(locks.map(({ nodeId, name }) => ({ nodeId, name })), [{ nodeId: s.nodeId, name: "Alice" }]);
  const listed = await emitAck(late, "canvas:editing-list", { workspaceId: s.workspace.id });
  assert.deepEqual(listed.locks.map(({ nodeId, name }) => ({ nodeId, name })), [{ nodeId: s.nodeId, name: "Alice" }]);

  const stopped = waitForEvent(s.b, "canvas:editing-stopped", 2000);
  s.a.close();
  assert.ok(await stopped, "released on disconnect");
  assert.equal((await emitAck(s.b, "canvas:editing", payload)).ok, true);
});

test("a lock without heartbeat expires after 30s (memory and Redis stores)", async (t) => {
  const { MemoryEditLockStore, RedisEditLockStore, EDIT_LOCK_TTL_MS } = await import("../src/socket/edit-lock-store.js");
  const stores = [new MemoryEditLockStore()];
  let redis;
  if (hasRedis) {
    redis = new IORedis(TEST_REDIS_URL, { keyPrefix: "scrybe-test:" });
    stores.push(new RedisEditLockStore(redis));
  }
  t.after(() => redis?.quit());

  for (const store of stores) {
    const start = Date.now();
    const clock = mock.method(Date, "now", () => start);
    try {
      assert.equal((await store.acquire("w", "n", { userId: "a", name: "A", socketId: "s1" })).ok, true);
      clock.mock.mockImplementation(() => start + EDIT_LOCK_TTL_MS - 1000);
      assert.equal((await store.acquire("w", "n", { userId: "b", name: "B", socketId: "s2" })).ok, false, "still held");
      clock.mock.mockImplementation(() => start + EDIT_LOCK_TTL_MS + 1000);
      assert.equal((await store.acquire("w", "n", { userId: "b", name: "B", socketId: "s2" })).ok, true, "expired");
    } finally {
      clock.mock.restore();
    }
  }
});

test("locks hold across instances", async (t) => {
  if (!hasRedis) return t.skip("needs Redis");
  const s = await setup({ baseUrlB: instanceB.baseUrl });
  t.after(() => [s.a, s.b].forEach((socket) => socket.close()));
  const payload = { workspaceId: s.workspace.id, nodeId: s.nodeId };

  const seen = waitForEvent(s.b, "canvas:editing", 1000);
  assert.equal((await emitAck(s.a, "canvas:editing", payload)).ok, true); // instance A
  assert.equal((await seen)?.name, "Alice", "B's instance relays the lock");
  const refused = await emitAck(s.b, "canvas:editing", payload); // instance B
  assert.equal(refused.ok, false);
  assert.equal(refused.holder.name, "Alice");
});

test("stale text edits get 409 with the current node; moves don't conflict", async () => {
  const s = await setup();
  [s.a, s.b].forEach((socket) => socket.close());
  const url = `/api/v1/workspaces/${s.workspace.id}/canvas/nodes/${s.nodeId}`;

  // Both start editing version 0.
  const first = await request(ctx.app).patch(url).set(bearer(s.alice.token)).send({ data: { text: "Alice's text" }, expectedTextVersion: 0 });
  assert.equal(first.status, 200);
  assert.equal(first.body.data.node.textVersion, 1);

  const moved = await request(ctx.app).patch(url).set(bearer(s.alice.token)).send({ x: 50 });
  assert.equal(moved.status, 200);
  assert.equal(moved.body.data.node.textVersion, 1, "a move does not bump the text version");

  const stale = await request(ctx.app).patch(url).set(bearer(s.bob.token)).send({ data: { text: "Bob's text" }, expectedTextVersion: 0 });
  assert.equal(stale.status, 409);
  assert.equal(stale.body.code, "NODE_CONFLICT");
  assert.equal(stale.body.data.node.data.text, "Alice's text", "client gets the latest text");
  assert.equal(stale.body.data.node.textVersion, 1);

  const retry = await request(ctx.app).patch(url).set(bearer(s.bob.token)).send({ data: { text: "Bob's text" }, expectedTextVersion: 1 });
  assert.equal(retry.status, 200);
  assert.equal(retry.body.data.node.textVersion, 2);

  // Non-text changes with a stale version still go through.
  const style = await request(ctx.app).patch(url).set(bearer(s.alice.token)).send({ data: { text: "Bob's text", fill: "#FFFFFF" }, expectedTextVersion: 0 });
  assert.equal(style.status, 200);
});
