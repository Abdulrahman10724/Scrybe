import { test, before, after, mock } from "node:test";
import assert from "node:assert/strict";
import axios from "axios";
import request from "supertest";
import { ObjectId } from "mongodb";

import { redisAvailable, startHarness, stopHarness } from "./helpers/harness.js";
import { bearer, createWorkspace, registerUser } from "./helpers/fixtures.js";

// A key must be set for the classifier to call OpenRouter at all; the HTTP
// call itself is mocked, nothing leaves the machine.
process.env.OPENROUTER_API_KEY = "test-key";
process.env.OPENROUTER_MODEL = "primary/model";
process.env.OPENROUTER_FALLBACK_MODEL = "fallback/model";

let ctx;
let hasRedis = false;
let worker;
const calls = [];

before(async () => {
  hasRedis = await redisAvailable();
  ctx = await startHarness({ redis: hasRedis });
  mock.method(axios, "post", async (url, body) => {
    calls.push(body.model);
    return { data: { choices: [{ message: { content: "Question" } }] } };
  });
  if (hasRedis) {
    // Starts the BullMQ classification worker in this process.
    worker = await import("../src/workers/classification.worker.js");
  }
});
after(async () => {
  mock.restoreAll();
  await worker?.createClassificationWorker?.().close();
  await stopHarness();
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const waitFor = async (predicate, ms = 10000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await predicate()) return true;
    await sleep(100);
  }
  return false;
};

const nodeDoc = (id) => ctx.db.collection("canvasNodes").findOne({ _id: new ObjectId(id) });

test("typing a 41-character note keystroke by keystroke makes one API call", async (t) => {
  if (!hasRedis) return t.skip("needs Redis (BullMQ debounce)");
  const owner = await registerUser(ctx.app, ctx.db);
  const workspace = await createWorkspace(ctx.app, owner.token);
  const base = `/api/v1/workspaces/${workspace.id}/canvas/nodes`;
  const created = await request(ctx.app).post(base).set(bearer(owner.token)).send({ type: "sticky", x: 0, y: 0, data: { text: "" } });
  const nodeId = created.body.data.node.id;

  const text = "Which database should we use for sessions";
  assert.equal(text.length, 41);
  calls.length = 0;
  // One PATCH per keystroke, like the editor's autosave.
  for (let i = 1; i <= text.length; i += 1) {
    const res = await request(ctx.app).patch(`${base}/${nodeId}`).set(bearer(owner.token)).send({ data: { text: text.slice(0, i) } });
    assert.equal(res.status, 200);
  }

  assert.ok(await waitFor(async () => (await nodeDoc(nodeId))?.aiClassification === "Question"), "classified");
  await sleep(2500); // any straggler job would have run by now
  assert.equal(calls.length, 1, `exactly one OpenRouter call, got ${calls.length}`);
});

test("identical text is never sent twice (7-day cache)", async (t) => {
  if (!hasRedis) return t.skip("needs Redis (BullMQ worker)");
  const owner = await registerUser(ctx.app, ctx.db);
  const workspace = await createWorkspace(ctx.app, owner.token);
  const base = `/api/v1/workspaces/${workspace.id}/canvas/nodes`;
  const text = "Should we ship the beta on Friday?";

  calls.length = 0;
  const first = await request(ctx.app).post(base).set(bearer(owner.token)).send({ type: "sticky", x: 0, y: 0, data: { text } });
  assert.ok(await waitFor(async () => (await nodeDoc(first.body.data.node.id))?.aiClassification));
  assert.equal(calls.length, 1);

  // Same title, different case/spacing, in another node.
  const second = await request(ctx.app).post(base).set(bearer(owner.token)).send({ type: "sticky", x: 9, y: 9, data: { text: "  should we SHIP the beta   on friday?" } });
  assert.ok(await waitFor(async () => (await nodeDoc(second.body.data.node.id))?.aiClassification === "Question"));
  assert.equal(calls.length, 1, "served from the cache");
});

test("429 on the primary model falls back; all rate limited -> Retry-After for the worker", async () => {
  const { classifyWithOpenRouter } = await import("../src/services/ai.service.js");
  const limited = (seconds) => Object.assign(new Error("rate limited"), { response: { status: 429, headers: { "retry-after": String(seconds) } } });

  const models = [];
  const post = mock.method(axios, "post", async (url, body) => {
    models.push(body.model);
    if (body.model === "primary/model") throw limited(3);
    return { data: { choices: [{ message: { content: "Decision" } }] } };
  });
  assert.equal(await classifyWithOpenRouter("We picked Postgres", { strict: true }), "Decision");
  assert.deepEqual(models, ["primary/model", "fallback/model"]);
  post.mock.restore();

  const both = mock.method(axios, "post", async (url, body) => {
    throw limited(body.model === "primary/model" ? 3 : 7);
  });
  await assert.rejects(classifyWithOpenRouter("anything", { strict: true }), (error) => error.retryAfterMs === 7000);
  both.mock.restore();

  // Auth errors don't try the fallback.
  const authModels = [];
  const auth = mock.method(axios, "post", async (url, body) => {
    authModels.push(body.model);
    throw Object.assign(new Error("no"), { response: { status: 401, headers: {} } });
  });
  await assert.rejects(classifyWithOpenRouter("anything", { strict: true }));
  assert.deepEqual(authModels, ["primary/model"]);
  auth.mock.restore();
});

test("classification never logs the user's text", async () => {
  const logger = (await import("../src/utils/logger.util.js")).default;
  const { classifyNodeContent } = await import("../src/services/classification.service.js");
  const lines = [];
  const spies = ["debug", "info", "warn", "error"].map((level) =>
    mock.method(logger, level, (...args) => lines.push(JSON.stringify(args))),
  );
  const post = mock.method(axios, "post", async () => ({ data: { choices: [{ message: { content: "Action" } }] } }));
  try {
    await classifyNodeContent("Secret launch codename Bluebird\nmore private notes", { strict: true });
  } finally {
    spies.forEach((spy) => spy.mock.restore());
    post.mock.restore();
  }
  assert.ok(lines.length > 0, "something was logged");
  assert.equal(lines.some((line) => /Bluebird|private notes/.test(line)), false, lines.join("\n"));
});
