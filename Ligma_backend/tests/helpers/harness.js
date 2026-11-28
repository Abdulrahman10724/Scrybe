// Shared integration-test harness: boots an in-memory MongoDB replica set
// (so transactions work), the real Express app and Socket.IO on an
// ephemeral port. Redis is disabled; BullMQ enqueue calls reject
// immediately and are already caught by the services.
import http from "node:http";
import crypto from "node:crypto";
import path from "node:path";
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";
import { MongoClient } from "mongodb";
import IORedis from "ioredis";
import { MongoMemoryReplSet } from "mongodb-memory-server";

// Redis-backed tests use DB 15 of TEST_REDIS_URL (default local Redis) and
// flush it first. Without a reachable Redis those tests are skipped.
export const TEST_REDIS_URL = process.env.TEST_REDIS_URL || "redis://127.0.0.1:6379/15";

export const redisAvailable = async () => {
  const client = new IORedis(TEST_REDIS_URL, { lazyConnect: true, maxRetriesPerRequest: 0, retryStrategy: () => null, connectTimeout: 1000 });
  client.on("error", () => {});
  try {
    await client.connect();
    await client.ping();
    return true;
  } catch {
    return false;
  } finally {
    client.disconnect();
  }
};

// Every MongoDB command the app issues, by name (commandStarted events).
const commandCounts = new Map();
const originalConnect = MongoClient.prototype.connect;
MongoClient.prototype.connect = function patchedConnect(...args) {
  this.monitorCommands = true;
  this.on("commandStarted", (event) => {
    commandCounts.set(event.commandName, (commandCounts.get(event.commandName) || 0) + 1);
  });
  return originalConnect.apply(this, args);
};
export const resetCommandCounts = () => commandCounts.clear();
export const getCommandCounts = () => Object.fromEntries(commandCounts);
export const totalCommands = () => [...commandCounts.values()].reduce((a, b) => a + b, 0);

export const CLIENT_URL = "http://localhost:5173";

let replSet;
let server;
let baseUrl;
let modules;

export const startHarness = async ({ redis = false } = {}) => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: "wiredTiger" },
    instanceOpts: [{ launchTimeout: 60000 }],
  });

  process.env.NODE_ENV = "test";
  process.env.MONGODB_URI = replSet.getUri("scrybe_test");
  process.env.JWT_SECRET = "test-secret-" + crypto.randomBytes(8).toString("hex");
  process.env.CLIENT_URL = CLIENT_URL;
  process.env.SOCKET_CORS_ORIGIN = CLIENT_URL;
  process.env.REDIS_ENABLED = redis ? "true" : "false";
  process.env.REDIS_URL = TEST_REDIS_URL;
  if (redis) {
    const flush = new IORedis(TEST_REDIS_URL);
    await flush.flushdb();
    flush.disconnect();
  }
  process.env.LOG_LEVEL = process.env.LOG_LEVEL || "error";
  process.env.HEALTH_TOKEN = "health-test-token";
  process.env.TRUST_PROXY_HOPS = "2"; // production topology: Vercel + Render

  const db = await import("../../src/config/db.config.js");
  await db.connectDB();
  const { ensureAllIndexes } = await import("../../src/models/indexes.js");
  await ensureAllIndexes();
  const { createApp } = await import("../../src/app.js");
  const socket = await import("../../src/socket/socket.service.js");

  const app = createApp();
  server = http.createServer(app);
  socket.initSocket(server);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  modules = { db, app, socket };
  return { app, baseUrl, db: db.getDb() };
};

export const stopHarness = async () => {
  await modules?.socket?.closeSocket?.();
  if (server?.listening) await new Promise((resolve) => server.close(resolve));
  const { closeBullMQInfrastructure } = await import("../../src/config/bullmq.config.js");
  await closeBullMQInfrastructure();
  const { closeAppRedis } = await import("../../src/config/app-redis.js");
  await closeAppRedis();
  await modules?.db?.closeDB();
  await replSet?.stop();
};

export const getBaseUrl = () => baseUrl;

// Forks tests/helpers/instance-child.js: a second backend instance sharing
// this harness's MongoDB and Redis (call after startHarness).
export const startSecondInstance = () =>
  new Promise((resolve, reject) => {
    const child = fork(path.join(path.dirname(fileURLToPath(import.meta.url)), "instance-child.js"), [], {
      env: process.env,
      stdio: ["ignore", "inherit", "inherit", "ipc"],
    });
    const call = (type) =>
      new Promise((res) => {
        const onMessage = (message) => {
          if (message?.type === type) {
            child.off("message", onMessage);
            res(message);
          }
        };
        child.on("message", onMessage);
        child.send({ type });
      });
    child.once("message", (message) => {
      if (message?.type !== "ready") return reject(new Error("second instance failed to start"));
      resolve({
        baseUrl: `http://127.0.0.1:${message.port}`,
        counts: async () => (await call("counts")).counts,
        reset: () => call("reset"),
        kill: () => child.kill("SIGKILL"),
        stop: () =>
          new Promise((res) => {
            child.once("exit", res);
            child.send({ type: "stop" });
          }),
      });
    });
    child.once("error", reject);
  });
