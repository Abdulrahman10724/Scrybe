// Child process: boots the real backend (Express + Socket.IO, optional
// Redis adapter) against an in-memory MongoDB replica set, counts every
// MongoDB command by name, and answers stats requests over IPC.
import http from "node:http";
import { backendModule, backendRequire } from "./paths.mjs";

const { MongoClient } = backendRequire("mongodb");
const { MongoMemoryReplSet } = backendRequire("mongodb-memory-server");

const counts = new Map();
let counting = true;
const originalConnect = MongoClient.prototype.connect;
MongoClient.prototype.connect = function patchedConnect(...args) {
  this.monitorCommands = true;
  this.on("commandStarted", (event) => {
    if (counting) counts.set(event.commandName, (counts.get(event.commandName) || 0) + 1);
  });
  return originalConnect.apply(this, args);
};

const replSet = await MongoMemoryReplSet.create({
  replSet: { count: 1, storageEngine: "wiredTiger" },
  instanceOpts: [{ launchTimeout: 60000 }],
});

Object.assign(process.env, {
  NODE_ENV: "production",
  COOKIE_SECURE: "false",
  MONGODB_URI: replSet.getUri("scrybe_perf"),
  JWT_SECRET: "perf-secret",
  OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY || "perf-no-network",
  OPENROUTER_BASE_URL: "http://127.0.0.1:9/never",
  CLIENT_URL: process.env.PERF_CLIENT_URL || "http://localhost:5173",
  SOCKET_CORS_ORIGIN: process.env.PERF_CLIENT_URL || "http://localhost:5173",
  LOG_LEVEL: "error",
  REDIS_ENABLED: process.env.PERF_REDIS === "0" ? "false" : "true",
  REDIS_URL: process.env.REDIS_URL || "redis://127.0.0.1:6379",
  TRUST_PROXY_HOPS: "1",
});

// Some builds of the app (after B4) need indexes created before listen.
const db = await backendModule("src/config/db.config.js");
await db.connectDB();
try {
  const indexes = await backendModule("src/models/indexes.js");
  await indexes.ensureAllIndexes?.();
} catch {
  /* baseline: no central index module */
}

const { createApp } = await backendModule("src/app.js");
const socket = await backendModule("src/socket/socket.service.js");
const app = createApp({ isBackgroundJobsEnabled: () => false });
const server = http.createServer(app);
await socket.initSocket(server);
await new Promise((resolve) => server.listen(Number(process.env.PERF_PORT || 0), "127.0.0.1", resolve));

let cpuMark = process.cpuUsage();
let timeMark = process.hrtime.bigint();

process.on("message", async (message) => {
  if (message?.type === "reset") {
    counts.clear();
    cpuMark = process.cpuUsage();
    timeMark = process.hrtime.bigint();
    process.send({ type: "reset-ok" });
  } else if (message?.type === "stats") {
    const cpu = process.cpuUsage(cpuMark);
    const elapsedMs = Number(process.hrtime.bigint() - timeMark) / 1e6;
    process.send({
      type: "stats",
      elapsedMs,
      cpuPercent: ((cpu.user + cpu.system) / 1000 / elapsedMs) * 100,
      commands: Object.fromEntries(counts),
      rssMb: process.memoryUsage().rss / 1024 / 1024,
    });
  } else if (message?.type === "stop") {
    counting = false;
    try {
      if (socket.closeSocket) await socket.closeSocket();
      else socket.getIO().close();
    } catch { /* ignore */ }
    await db.closeDB().catch(() => {});
    await replSet.stop();
    process.exit(0);
  }
});

process.send({ type: "ready", port: server.address().port, mongoUri: process.env.MONGODB_URI });
