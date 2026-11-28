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
