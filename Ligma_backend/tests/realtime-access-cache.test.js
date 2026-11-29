import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

import {
  getCommandCounts,
  redisAvailable,
  resetCommandCounts,
  startHarness,
  startSecondInstance,
  stopHarness,
  totalCommands,
} from "./helpers/harness.js";
import {
  addMember,
  bearer,
  connectSocket,
  createWorkspace,
  emitAck,
  registerUser,
  waitForEvent,
} from "./helpers/fixtures.js";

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

const STICKY = { text: "x", width: 200, height: 160 };

const setup = async ({ baseUrl } = {}) => {
  const owner = await registerUser(ctx.app, ctx.db);
  const member = await registerUser(ctx.app, ctx.db);
  const other = await registerUser(ctx.app, ctx.db);
  const workspace = await createWorkspace(ctx.app, owner.token);
  await addMember(ctx.db, workspace.id, member.user.id, "Contributor");
  await addMember(ctx.db, workspace.id, other.user.id, "Contributor");
  const node = await request(ctx.app)
    .post(`/api/v1/workspaces/${workspace.id}/canvas/nodes`)
    .set(bearer(owner.token))
    .send({ type: "sticky", x: 0, y: 0, data: STICKY });
  const nodeId = node.body.data.node.id;

  const observer = await connectSocket(owner.token, baseUrl);
  const actor = await connectSocket(member.token, baseUrl);
  const otherActor = await connectSocket(other.token, baseUrl);
  for (const socket of [observer, actor, otherActor]) {
    assert.equal((await emitAck(socket, "workspace:join", { workspaceId: workspace.id })).success, true);
  }
  return { owner, member, other, workspace, nodeId, observer, actor, otherActor };
};

const drag = (socket, workspaceId, nodeId, x) => socket.emit("canvas:drag", { workspaceId, nodeId, x, y: 1 });

// The observer receives the actor's drag (true) or not (false).
const relays = async ({ observer, actor, workspace, nodeId }, x = Math.floor(Math.random() * 1e5)) => {
  const received = new Promise((resolve) => {
    const timer = setTimeout(() => {
      observer.off("canvas:drag", handler);
      resolve(false);
    }, 600);
    const handler = (payload) => {
      if (payload.nodeId === nodeId && payload.x === x) {
        clearTimeout(timer);
        observer.off("canvas:drag", handler);
        resolve(true);
      }
    };
    observer.on("canvas:drag", handler);
  });
  drag(actor, workspace.id, nodeId, x);
  return received;
};

const closeAll = (...sockets) => sockets.forEach((socket) => socket.close());

test("relay events issue zero MongoDB commands once the cache is warm", async () => {
  const s = await setup();
  const w = s.workspace.id;
  assert.equal(await relays(s), true, "warm-up drag relays");

  resetCommandCounts();
  const received = { drag: 0, resize: 0, rotate: 0, text: 0, data: 0 };
  for (const event of Object.keys(received)) s.observer.on(`canvas:${event}`, () => (received[event] += 1));
  // ~50 events/s: under the per-socket limit (60/s), like a real 30Hz client.
  const ROUNDS = 12;
  for (let i = 0; i < ROUNDS; i += 1) {
    drag(s.actor, w, s.nodeId, i);
    s.actor.emit("canvas:resize", { workspaceId: w, nodeId: s.nodeId, x: i, y: 0, data: { width: 210 + i, height: 160 } });
    s.actor.emit("canvas:rotate", { workspaceId: w, nodeId: s.nodeId, rotation: i });
    s.actor.emit("canvas:text", { workspaceId: w, nodeId: s.nodeId, value: `t${i}` });
    s.actor.emit("canvas:data", { workspaceId: w, nodeId: s.nodeId, patch: { fill: "#FFFFFF" } });
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  await new Promise((resolve) => setTimeout(resolve, 500));

  try {
    // drag is volatile (droppable under backpressure); the others are not.
    assert.ok(received.drag >= ROUNDS - 2, `drag relayed (${received.drag}/${ROUNDS})`);
    for (const event of ["resize", "rotate", "text", "data"]) {
      assert.equal(received[event], ROUNDS, `${event} relayed`);
    }
    assert.equal(totalCommands(), 0, `no MongoDB commands, got ${JSON.stringify(getCommandCounts())}`);
  } finally {
    closeAll(s.observer, s.actor, s.otherActor);
  }
});

test("same instance: demotion, removal, permissions, lock and delete block relays immediately", async (t) => {
  const s = await setup();
  t.after(() => closeAll(s.observer, s.actor, s.otherActor));
  const base = `/api/v1/workspaces/${s.workspace.id}`;
  const auth = bearer(s.owner.token);

  // Permissions: only `other` may edit the node now.
  assert.equal(await relays(s), true);
  await request(ctx.app).patch(`${base}/canvas/nodes/${s.nodeId}/permissions`).set(auth).send({ allowedUserIds: [s.other.user.id] });
  assert.equal(await relays(s), false, "user removed from allowedUserIds is blocked");
  assert.equal(await relays({ ...s, actor: s.otherActor }), true, "allowed user still relays");

  await request(ctx.app).patch(`${base}/canvas/nodes/${s.nodeId}/permissions`).set(auth).send({ allowedUserIds: [] });
  assert.equal(await relays(s), true);
  await request(ctx.app).patch(`${base}/canvas/nodes/${s.nodeId}/lock`).set(auth);
  assert.equal(await relays(s), false, "locked node is blocked");
  await request(ctx.app).patch(`${base}/canvas/nodes/${s.nodeId}/unlock`).set(auth);
  assert.equal(await relays(s), true);

  await request(ctx.app).patch(`${base}/members/${s.member.user.id}/role`).set(auth).send({ role: "Viewer" });
  assert.equal(await relays(s), false, "demoted Viewer is blocked");
  await request(ctx.app).patch(`${base}/members/${s.member.user.id}/role`).set(auth).send({ role: "Contributor" });
  assert.equal(await relays(s), true, "promoted back");

  await request(ctx.app).delete(`${base}/canvas/nodes/${s.nodeId}`).set(auth);
  assert.equal(await relays(s), false, "deleted node is blocked");
});

test("across two instances: every access change blocks relays on the other instance at once", async (t) => {
  if (!hasRedis) return t.skip("needs Redis");
  // Sockets live on instance B; every REST change goes to instance A.
  const s = await setup({ baseUrl: instanceB.baseUrl });
  t.after(() => closeAll(s.observer, s.actor, s.otherActor));
  const base = `/api/v1/workspaces/${s.workspace.id}`;
  const auth = bearer(s.owner.token);

  assert.equal(await relays(s), true, "warm cache on B");
  await request(ctx.app).patch(`${base}/canvas/nodes/${s.nodeId}/permissions`).set(auth).send({ allowedUserIds: [s.other.user.id] });
  assert.equal(await relays(s), false, "allowedUserIds change reached B before the response");
  assert.equal(await relays({ ...s, actor: s.otherActor }), true);
  await request(ctx.app).patch(`${base}/canvas/nodes/${s.nodeId}/permissions`).set(auth).send({ allowedUserIds: [] });

  assert.equal(await relays(s), true);
  await request(ctx.app).patch(`${base}/canvas/nodes/${s.nodeId}/lock`).set(auth);
  assert.equal(await relays(s), false, "lock reached B");
  await request(ctx.app).patch(`${base}/canvas/nodes/${s.nodeId}/unlock`).set(auth);
  assert.equal(await relays(s), true, "unlock reached B");

  await request(ctx.app).patch(`${base}/members/${s.member.user.id}/role`).set(auth).send({ role: "Viewer" });
  assert.equal(await relays(s), false, "demotion reached B");
  await request(ctx.app).patch(`${base}/members/${s.member.user.id}/role`).set(auth).send({ role: "Contributor" });
  assert.equal(await relays(s), true);

  await request(ctx.app).delete(`${base}/members/${s.member.user.id}`).set(auth);
  assert.equal(await relays(s), false, "removed member is blocked on B");
  const cursor = waitForEvent(s.observer, "workspace:cursor", 400);
  s.actor.emit("workspace:cursor", { workspaceId: s.workspace.id, x: 1, y: 1 });
  assert.equal(await cursor, null, "removed member's cursor is dropped on B");

  // Workspace delete: the remaining contributor is blocked too.
  assert.equal(await relays({ ...s, actor: s.otherActor }), true);
  await request(ctx.app).delete(base).set(auth).send({ confirmTitle: "Test Workspace" });
  assert.equal(await relays({ ...s, actor: s.otherActor }), false, "deleted workspace is blocked on B");
});
