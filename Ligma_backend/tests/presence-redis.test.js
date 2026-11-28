import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

import { TEST_REDIS_URL, redisAvailable, startHarness, startSecondInstance, stopHarness } from "./helpers/harness.js";
import { addMember, bearer, connectSocket, createWorkspace, emitAck, registerUser } from "./helpers/fixtures.js";

// Short TTL so a crashed instance's users expire within the test.
process.env.PRESENCE_TTL_MS = "3000";

let ctx;
let hasRedis = false;

before(async () => {
  hasRedis = await redisAvailable();
  if (hasRedis) ctx = await startHarness({ redis: true });
});
after(async () => {
  if (hasRedis) await stopHarness();
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Resolves with the first workspace:presence payload matching `predicate`.
const presenceWhere = (socket, predicate, ms = 8000) =>
  new Promise((resolve) => {
    const timer = setTimeout(() => {
      socket.off("workspace:presence", handler);
      resolve(null);
    }, ms);
    const handler = (payload) => {
      if (predicate(payload.users.map((u) => u.userId))) {
        clearTimeout(timer);
        socket.off("workspace:presence", handler);
        resolve(payload);
      }
    };
    socket.on("workspace:presence", handler);
  });

const workspaceWith = async (...members) => {
  const owner = await registerUser(ctx.app, ctx.db);
  const workspace = await createWorkspace(ctx.app, owner.token);
  for (const member of members) await addMember(ctx.db, workspace.id, member.user.id, "Contributor");
  return { owner, workspace };
};

const join = async (socket, workspaceId) =>
  assert.equal((await emitAck(socket, "workspace:join", { workspaceId })).success, true);

test("presence is shared: two tabs on two instances, offline only after the last one", async (t) => {
  if (!hasRedis) return t.skip("needs Redis");
  const instanceB = await startSecondInstance();
  t.after(() => instanceB.stop());
  const user = await registerUser(ctx.app, ctx.db);
  const { owner, workspace } = await workspaceWith(user);

  const observer = await connectSocket(owner.token); // instance A
  await join(observer, workspace.id);
  const tabA = await connectSocket(user.token); // instance A
  const tabB = await connectSocket(user.token, instanceB.baseUrl); // instance B
  t.after(() => [observer, tabA, tabB].forEach((s) => s.close()));

  const both = presenceWhere(observer, (ids) => ids.includes(user.user.id));
  await join(tabA, workspace.id);
  await join(tabB, workspace.id);
  assert.ok(await both, "user online");

  // The observer on A also sees a presence update produced on B.
  const afterCloseA = presenceWhere(observer, (ids) => ids.length === 2);
  tabA.close();
  assert.ok(await afterCloseA, "still online with the tab on instance B");

  const afterCloseB = presenceWhere(observer, (ids) => !ids.includes(user.user.id));
  tabB.close();
  const payload = await afterCloseB;
  assert.ok(payload, "offline after the last tab (on another instance) closed");
  assert.deepEqual(payload.users.map((u) => u.userId), [owner.user.id]);
  assert.deepEqual(Object.keys(payload.users[0]).sort(), ["avatarUrl", "email", "lastSeenAt", "name", "online", "userId"]);
});

test("a crashed instance's users expire from presence (TTL)", async (t) => {
  if (!hasRedis) return t.skip("needs Redis");
  const instanceB = await startSecondInstance();
  const user = await registerUser(ctx.app, ctx.db);
  const { owner, workspace } = await workspaceWith(user);

  const observer = await connectSocket(owner.token);
  await join(observer, workspace.id);
  const ghost = await connectSocket(user.token, instanceB.baseUrl);
  t.after(() => [observer, ghost].forEach((s) => s.close()));
  const online = presenceWhere(observer, (ids) => ids.includes(user.user.id));
  await join(ghost, workspace.id);
  assert.ok(await online);

  const started = Date.now();
  const gone = presenceWhere(observer, (ids) => !ids.includes(user.user.id), 10000);
  instanceB.kill(); // SIGKILL: no disconnect handlers run
  assert.ok(await gone, "ghost user removed without the crashed instance's help");
  const took = Date.now() - started;
  assert.ok(took <= 3000 + 1000 + 1500, `expired within TTL + one heartbeat (took ${took}ms)`);
});

test("zone presence is shared across instances", async (t) => {
  if (!hasRedis) return t.skip("needs Redis");
  const instanceB = await startSecondInstance();
  t.after(() => instanceB.stop());
  const user = await registerUser(ctx.app, ctx.db);
  const { owner, workspace } = await workspaceWith(user);
  const zone = await request(ctx.app)
    .post(`/api/v1/workspaces/${workspace.id}/zones`)
    .set(bearer(owner.token))
    .send({ name: "Z", x: 0, y: 0, width: 100, height: 100 });
  const zoneId = zone.body.data.zone.id;

  const observer = await connectSocket(owner.token);
  const mover = await connectSocket(user.token, instanceB.baseUrl);
  t.after(() => [observer, mover].forEach((s) => s.close()));
  await join(observer, workspace.id);
  await join(mover, workspace.id);

  const inZone = new Promise((resolve) => {
    observer.on("zone:presence", (payload) => {
      if (payload.presence?.[zoneId]?.some((u) => u.userId === user.user.id)) resolve(payload);
    });
  });
  mover.emit("workspace:cursor", { workspaceId: workspace.id, x: 10, y: 10 });
  const payload = await Promise.race([inZone, sleep(3000).then(() => null)]);
  assert.ok(payload, "observer on A sees the zone entered via B");
  assert.deepEqual(Object.keys(payload.presence[zoneId][0]).sort(), ["avatarUrl", "lastSeenAt", "name", "userId"]);
});

test("typing entries expire after ~6s and are cleaned up atomically", async (t) => {
  if (!hasRedis) return t.skip("needs Redis");
  const { RedisPresenceStore } = await import("../src/socket/presence-store.js");
  const store = new RedisPresenceStore({ url: TEST_REDIS_URL, prefix: "scrybe-test:", ttlMs: 3000 });
  t.after(() => store.close());

  await store.typingStart("w1", "c1", "u1");
  await store.typingStart("w1", "c2", "u1");
  assert.deepEqual(
    (await store.takeTyping("u1", "w1")).map((e) => e.channelId).sort(),
    ["c1", "c2"],
  );
  assert.deepEqual(await store.takeTyping("u1"), [], "taken once");

  await store.typingStart("w1", "c1", "u2");
  await sleep(6500);
  assert.deepEqual(await store.takeTyping("u2"), [], "expired by TTL");
});

test("two instances leaving at once: exactly one sees 'last socket'", async (t) => {
  if (!hasRedis) return t.skip("needs Redis");
  const { RedisPresenceStore } = await import("../src/socket/presence-store.js");
  const a = new RedisPresenceStore({ url: TEST_REDIS_URL, prefix: "scrybe-test:", ttlMs: 60000 });
  const b = new RedisPresenceStore({ url: TEST_REDIS_URL, prefix: "scrybe-test:", ttlMs: 60000 });
  t.after(() => Promise.all([a.close(), b.close()]));
  const user = { id: "u9", name: "U", email: "u@example.test" };

  for (let round = 0; round < 20; round += 1) {
    await a.join("w9", user, "s1");
    await b.join("w9", user, "s2");
    const results = await Promise.all([a.leave("w9", "u9", "s1"), b.leave("w9", "u9", "s2")]);
    assert.equal(results.filter(Boolean).length, 1, `round ${round}: one last socket`);
    assert.deepEqual(await a.list("w9"), []);
  }
});
