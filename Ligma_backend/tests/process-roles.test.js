import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { redisAvailable, startHarness, stopHarness } from "./helpers/harness.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let hasRedis = false;

before(async () => {
  hasRedis = await redisAvailable();
  if (hasRedis) await startHarness({ redis: true }); // provides MongoDB + env
});
after(async () => {
  if (hasRedis) await stopHarness();
});

// Starts a real process (index.js or worker.js) and collects its output.
const run = (entry, env) => {
  const child = spawn(process.execPath, [entry], {
    cwd: root,
    env: { ...process.env, LOG_LEVEL: "info", ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  child.stdout.on("data", (chunk) => (output += chunk));
  child.stderr.on("data", (chunk) => (output += chunk));
  const exited = new Promise((resolve) => child.once("exit", (code) => resolve(code)));
  const waitFor = async (pattern, ms = 30000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (pattern.test(output)) return true;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    return false;
  };
  return { child, exited, waitFor, output: () => output };
};

const canSignal = process.platform !== "win32"; // Windows can't deliver SIGTERM to a handler

test("npm run worker: workers only, no HTTP port, graceful SIGTERM", async (t) => {
  if (!hasRedis) return t.skip("needs Redis");
  const port = "5871";
  const proc = run("worker.js", { PORT: port });
  t.after(() => proc.child.kill("SIGKILL"));

  assert.ok(await proc.waitFor(/Process roles: api=false workers=true/), proc.output());
  assert.match(proc.output(), /Background job workers started/);
  await assert.rejects(fetch(`http://127.0.0.1:${port}/health`), "worker process does not listen");

  if (canSignal) {
    proc.child.kill("SIGTERM");
    assert.equal(await proc.exited, 0);
    assert.match(proc.output(), /Graceful shutdown complete/);
  }
});

test("RUN_WORKERS=false: API only, no workers", async (t) => {
  if (!hasRedis) return t.skip("needs Redis");
  const port = "5872";
  const proc = run("index.js", { PORT: port, RUN_WORKERS: "false" });
  t.after(() => proc.child.kill("SIGKILL"));

  assert.ok(await proc.waitFor(/Process roles: api=true workers=false/), proc.output());
  const res = await fetch(`http://127.0.0.1:${port}/health`);
  assert.equal(res.status, 200);
  assert.doesNotMatch(proc.output(), /Background job workers started/);

  if (canSignal) {
    proc.child.kill("SIGTERM");
    assert.equal(await proc.exited, 0);
    assert.match(proc.output(), /Graceful shutdown complete/);
  }
});

test("RUN_API=false and RUN_WORKERS=false refuses to start", async (t) => {
  if (!hasRedis) return t.skip("needs Redis");
  const proc = run("index.js", { RUN_API: "false", RUN_WORKERS: "false" });
  assert.notEqual(await proc.exited, 0);
  assert.match(proc.output(), /nothing to run/);
});
