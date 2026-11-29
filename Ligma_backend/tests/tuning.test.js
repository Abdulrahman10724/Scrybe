import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

import { startHarness, stopHarness } from "./helpers/harness.js";
import { bearer, createWorkspace, registerUser } from "./helpers/fixtures.js";

let ctx;
before(async () => {
  ctx = await startHarness();
});
after(stopHarness);

test("large JSON responses are gzip-compressed, tiny ones are not", async () => {
  const owner = await registerUser(ctx.app, ctx.db);
  const workspace = await createWorkspace(ctx.app, owner.token);
  const base = `/api/v1/workspaces/${workspace.id}/canvas/nodes`;
  for (let i = 0; i < 20; i += 1) {
    await request(ctx.app)
      .post(base)
      .set(bearer(owner.token))
      .send({ type: "sticky", x: i * 10, y: 0, data: { text: `Note ${i}`, width: 200, height: 160 } });
  }

  const big = await request(ctx.app).get(base).set(bearer(owner.token)).set("Accept-Encoding", "gzip");
  assert.equal(big.status, 200);
  assert.equal(big.headers["content-encoding"], "gzip");

  const small = await request(ctx.app).get("/health").set("Accept-Encoding", "gzip");
  assert.equal(small.headers["content-encoding"], undefined);
});

test("MongoDB client options come from env with sane defaults", async () => {
  const { buildClientOptions } = await import("../src/config/db.config.js");
  const options = buildClientOptions();
  assert.equal(options.maxPoolSize, 50);
  assert.equal(options.minPoolSize, 2);
  assert.equal(options.serverSelectionTimeoutMS, 10000);
  assert.equal(options.retryWrites, true);
  // Neither @mongodb-js/zstd nor snappy is installed here, so "auto" sends uncompressed.
  assert.equal(options.compressors, undefined);
});

test("request logging: one concise line per request, path only, health at debug", async () => {
  const { mock } = await import("node:test");
  const express = (await import("express")).default;
  const logger = (await import("../src/utils/logger.util.js")).default;
  const { requestLogger } = await import("../src/middleware/request-log.middleware.js");
  const info = mock.method(logger, "info", () => {});
  const debug = mock.method(logger, "debug", () => {});
  try {
    const app = express();
    app.use(requestLogger);
    app.get("/api/v1/thing", (req, res) => res.status(201).json({ ok: true }));
    app.get("/health", (req, res) => res.json({ ok: true }));

    await request(app).get("/api/v1/thing?token=secret-value");
    await request(app).get("/health");

    assert.equal(info.mock.callCount(), 1);
    const line = info.mock.calls[0].arguments[0];
    assert.match(line, /^GET \/api\/v1\/thing 201 \d+ms$/);
    assert.equal(line.includes("secret-value"), false, "query strings are never logged");
    assert.equal(debug.mock.callCount(), 1, "health checks log at debug");
  } finally {
    info.mock.restore();
    debug.mock.restore();
  }
});
