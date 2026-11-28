import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import request from "supertest";
import { ObjectId } from "mongodb";

import { startHarness, stopHarness } from "./helpers/harness.js";
import { bearer, createWorkspace, registerUser } from "./helpers/fixtures.js";
import { applyRange, rebuildToIndex } from "../src/replay/replay-engine.js";

let ctx;
let snapshotService;
before(async () => {
  ctx = await startHarness();
  snapshotService = await import("../src/services/replay-snapshot.service.js");
});
after(stopHarness);

const here = path.dirname(fileURLToPath(import.meta.url));
const normalize = (value) => JSON.parse(JSON.stringify(value));

// Deterministic pseudo-random event stream covering every event type with
// the payload shapes the services write.
const generateEvents = (workspaceId, userId, count) => {
  let seed = 42;
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const nodes = [];
  const tasks = [];
  const events = [];
  const start = Date.now() - count * 1000;
  for (let i = 0; i < count; i += 1) {
    const roll = rand();
    const base = { workspaceId, userId, nodeId: null, taskId: null, createdAt: new Date(start + Math.floor(i / 2) * 1000) };
    // Live nodes/tasks capped like a real board (~400 nodes, ~300 tasks).
    if ((roll < 0.12 && nodes.length < 400) || nodes.length === 0) {
      const id = new ObjectId();
      nodes.push(id);
      events.push({ ...base, eventType: "NODE_CREATED", nodeId: id, payload: { snapshot: { id: id.toString(), type: "sticky", x: i, y: i, data: { text: `n${i}` }, locked: false, allowedUserIds: [] } } });
    } else if (roll < 0.45) {
      const id = nodes[Math.floor(rand() * nodes.length)];
      events.push({ ...base, eventType: "NODE_MOVED", nodeId: id, payload: { previousPosition: { x: 0, y: 0 }, nextPosition: { x: i, y: -i } } });
    } else if (roll < 0.6) {
      const id = nodes[Math.floor(rand() * nodes.length)];
      events.push({ ...base, eventType: "NODE_UPDATED", nodeId: id, payload: { previousData: {}, nextData: { text: `t${i}`, fill: "#FFFFFF" }, nextPosition: { x: i, y: i } } });
    } else if (roll < 0.66) {
      const id = nodes[Math.floor(rand() * nodes.length)];
      events.push({ ...base, eventType: "NODE_RESIZED", nodeId: id, payload: { nextPosition: { x: 1, y: 2 }, previousData: {}, nextData: { width: 100 + i, height: 80 } } });
    } else if (roll < 0.7) {
      const id = nodes[Math.floor(rand() * nodes.length)];
      events.push({ ...base, eventType: rand() < 0.5 ? "NODE_LOCKED" : "NODE_UNLOCKED", nodeId: id, payload: { locked: true, lockedBy: userId.toString() } });
    } else if (roll < 0.73) {
      const id = nodes[Math.floor(rand() * nodes.length)];
      events.push({ ...base, eventType: "NODE_PERMISSION_CHANGED", nodeId: id, payload: { previousAllowedUserIds: [], nextAllowedUserIds: [userId.toString()] } });
    } else if (roll < 0.77 && nodes.length > 3) {
      const [id] = nodes.splice(Math.floor(rand() * nodes.length), 1);
      events.push({ ...base, eventType: "NODE_DELETED", nodeId: id, payload: { snapshot: { id: id.toString() } } });
    } else if ((roll < 0.87 && tasks.length < 300) || tasks.length === 0) {
      const id = new ObjectId();
      tasks.push(id);
      events.push({ ...base, eventType: "TASK_CREATED", taskId: id, payload: { snapshot: { id: id.toString(), title: `task ${i}`, type: "Action", status: "To Do", order: i } } });
    } else if (roll < 0.97) {
      const id = tasks[Math.floor(rand() * tasks.length)];
      events.push({ ...base, eventType: "TASK_UPDATED", taskId: id, payload: { previousFields: { status: "To Do" }, nextFields: { status: "Completed", title: `done ${i}` } } });
    } else if (tasks.length > 2) {
      const [id] = tasks.splice(Math.floor(rand() * tasks.length), 1);
      events.push({ ...base, eventType: "TASK_DELETED", taskId: id, payload: { snapshot: { id: id.toString() } } });
    } else {
      events.push({ ...base, eventType: "NODE_MOVED", nodeId: nodes[0], payload: { nextPosition: { x: 5, y: 5 } } });
    }
  }
  return events;
};

const seedWorkspace = async (count) => {
  const owner = await registerUser(ctx.app, ctx.db);
  const workspace = await createWorkspace(ctx.app, owner.token);
  const events = generateEvents(new ObjectId(workspace.id), new ObjectId(owner.user.id), count);
  for (let i = 0; i < events.length; i += 5000) {
    await ctx.db.collection("eventLogs").insertMany(events.slice(i, i + 5000));
  }
  return { owner, workspace };
};

// Every event of the workspace, oldest first, in the API's JSON form.
const allEventsJson = async (workspace, token) => {
  const events = [];
  let after = null;
  let from = 0;
  for (;;) {
    const res = await request(ctx.app)
      .get(`/api/v1/workspaces/${workspace.id}/replay/window`)
      .query(after ? { after, from, limit: 500 } : { at: -1, limit: 500 })
      .set(bearer(token));
    events.push(...res.body.data.events);
    if (!res.body.data.nextCursor) return events;
    after = res.body.data.nextCursor;
    from = events.length;
  }
};

test("the backend replay engine is a byte-identical copy of the frontend's", () => {
  const read = (file) => readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  assert.equal(
    read(path.join(here, "../src/replay/replay-engine.js")),
    read(path.join(here, "../../Ligma_frontend/Frontend/src/replay/engine/ReplayEngine.js")),
  );
});

test("snapshot + events after it equals a full replay, at every kind of position", async () => {
  const { owner, workspace } = await seedWorkspace(1050);
  const { created, eventCount } = await snapshotService.buildSnapshots(workspace.id, { every: 200 });
  assert.equal(eventCount, 1050);
  assert.equal(created, 5);
  assert.equal((await snapshotService.buildSnapshots(workspace.id, { every: 200 })).created, 0, "idempotent");

  const all = await allEventsJson(workspace, owner.token);
  assert.equal(all.length, 1050);

  for (const at of [-1, 0, 1, 198, 199, 200, 201, 399, 400, 777, 999, 1000, 1049]) {
    const res = await request(ctx.app)
      .get(`/api/v1/workspaces/${workspace.id}/replay/window`)
      .query({ at, limit: 500 })
      .set(bearer(owner.token));
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const { startIndex, baseState, events, total } = res.body.data;
    assert.equal(total, 1050);
    assert.ok(startIndex <= at + 1 && at - startIndex < 200, `at=${at}: snapshot ${startIndex} is the nearest one`);

    const fromSnapshot = applyRange(baseState, events, -1, at - startIndex);
    const full = rebuildToIndex(all, at);
    assert.deepEqual(normalize(fromSnapshot), normalize(full), `state at ${at}`);
  }
});

test("50,000 events: history and replay seeks stay fast", async () => {
  const { owner, workspace } = await seedWorkspace(50000);

  const buildStarted = Date.now();
  const { created } = await snapshotService.buildSnapshots(workspace.id, { every: 200 });
  const buildMs = Date.now() - buildStarted;
  assert.equal(created, 250);

  const time = async (fn) => {
    const started = performance.now();
    const result = await fn();
    return { ms: performance.now() - started, result };
  };

  const history = await time(() =>
    request(ctx.app).get(`/api/v1/workspaces/${workspace.id}/events`).query({ limit: 50 }).set(bearer(owner.token)),
  );
  assert.equal(history.result.body.data.events.length, 50);
  assert.ok(history.ms < 1000, `history first page ${history.ms.toFixed(0)}ms`);

  const seeks = [];
  for (const at of [0, 12345, 25000, 39999, 49999, 7, 31111]) {
    const seek = await time(async () => {
      const res = await request(ctx.app)
        .get(`/api/v1/workspaces/${workspace.id}/replay/window`)
        .query({ at, limit: 500 })
        .set(bearer(owner.token));
      const { startIndex, baseState, events } = res.body.data;
      // Client-side part of a seek: fold the events up to the target.
      return applyRange(baseState, events, -1, at - startIndex);
    });
    seeks.push(seek.ms);
    assert.ok(seek.ms < 1000, `seek to ${at}: ${seek.ms.toFixed(0)}ms`);
  }
  console.log(
    `# 50k events: snapshots built in ${buildMs}ms; history ${history.ms.toFixed(0)}ms; seeks ${seeks.map((ms) => ms.toFixed(0)).join("/")}ms`,
  );
});
