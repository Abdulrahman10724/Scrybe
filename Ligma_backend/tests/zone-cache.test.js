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
import { addMember, bearer, connectSocket, createWorkspace, emitAck, registerUser } from "./helpers/fixtures.js";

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

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const setup = async (baseUrl) => {
  const owner = await registerUser(ctx.app, ctx.db);
  const member = await registerUser(ctx.app, ctx.db);
  const workspace = await createWorkspace(ctx.app, owner.token);
  await addMember(ctx.db, workspace.id, member.user.id, "Contributor");
  const zone = await request(ctx.app)
    .post(`/api/v1/workspaces/${workspace.id}/zones`)
    .set(bearer(owner.token))
    .send({ name: "Zone A", x: 0, y: 0, width: 100, height: 100 });
  assert.equal(zone.status, 201, JSON.stringify(zone.body));

  const observer = await connectSocket(owner.token, baseUrl);
  const actor = await connectSocket(member.token, baseUrl);
  for (const socket of [observer, actor]) {
    assert.equal((await emitAck(socket, "workspace:join", { workspaceId: workspace.id })).success, true);
  }
  const presenceEvents = [];
  observer.on("zone:presence", (payload) => presenceEvents.push(payload));
  return { owner, member, workspace, zoneId: zone.body.data.zone.id, observer, actor, presenceEvents };
};

const cursor = (s, x, y) => s.actor.emit("workspace:cursor", { workspaceId: s.workspace.id, x, y });
const zoneOf = (payload, userId) =>
  Object.entries(payload?.presence || {}).find(([, users]) => users.some((u) => u.userId === userId))?.[0] || null;

test("cursor traffic: zero MongoDB commands once zones are cached, presence only on zone change", async (t) => {
  const s = await setup();
  t.after(() => [s.observer, s.actor].forEach((socket) => socket.close()));

  cursor(s, 50, 50); // warm-up: loads the zones once, enters Zone A
  await sleep(300);
  assert.equal(zoneOf(s.presenceEvents.at(-1), s.member.user.id), s.zoneId);

  resetCommandCounts();
  s.presenceEvents.length = 0;
  for (let i = 0; i < 30; i += 1) {
    cursor(s, 10 + i, 20 + i); // still inside Zone A
    await sleep(30);
  }
  await sleep(4500); // longer than the old 4s zone TTL
  cursor(s, 60, 60);
  await sleep(300);

  assert.equal(s.presenceEvents.length, 0, "no zone:presence while the zone does not change");
  assert.equal(totalCommands(), 0, `no MongoDB commands, got ${JSON.stringify(getCommandCounts())}`);

  cursor(s, 900, 900); // leaves the zone
  await sleep(300);
  assert.equal(s.presenceEvents.length, 1, "one broadcast when the zone changes");
  assert.equal(zoneOf(s.presenceEvents[0], s.member.user.id), null);
});

const movedZoneIsSeen = async (s, baseUrlLabel) => {
  cursor(s, 50, 50);
  await sleep(300);
  assert.equal(zoneOf(s.presenceEvents.at(-1), s.member.user.id), s.zoneId, `${baseUrlLabel}: in zone`);

  const moved = await request(ctx.app)
    .patch(`/api/v1/workspaces/${s.workspace.id}/zones/${s.zoneId}`)
    .set(bearer(s.owner.token))
    .send({ x: 500, y: 500 });
  assert.equal(moved.status, 200, JSON.stringify(moved.body));

  // Right after the response, without waiting for any TTL.
  cursor(s, 550, 550);
  await sleep(300);
  assert.equal(zoneOf(s.presenceEvents.at(-1), s.member.user.id), s.zoneId, `${baseUrlLabel}: moved zone used at once`);
};

test("zone edits invalidate the cache immediately", async (t) => {
  const s = await setup();
  t.after(() => [s.observer, s.actor].forEach((socket) => socket.close()));
  await movedZoneIsSeen(s, "same instance");
});

test("zone edits invalidate the cache on another instance", async (t) => {
  if (!hasRedis) return t.skip("needs Redis");
  const s = await setup(instanceB.baseUrl);
  t.after(() => [s.observer, s.actor].forEach((socket) => socket.close()));
  await movedZoneIsSeen(s, "instance B");
});
