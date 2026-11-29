// A second backend instance in its own process, sharing MongoDB and Redis
// with the in-process test harness (multi-instance tests). Inherits the
// harness environment (MONGODB_URI, JWT_SECRET, REDIS_URL, ...).
import http from "node:http";
import { MongoClient } from "mongodb";

const counts = new Map();
const originalConnect = MongoClient.prototype.connect;
MongoClient.prototype.connect = function patchedConnect(...args) {
  this.monitorCommands = true;
  this.on("commandStarted", (event) => counts.set(event.commandName, (counts.get(event.commandName) || 0) + 1));
  return originalConnect.apply(this, args);
};

const db = await import("../../src/config/db.config.js");
await db.connectDB();
const { createApp } = await import("../../src/app.js");
const socket = await import("../../src/socket/socket.service.js");

const server = http.createServer(createApp());
await socket.initSocket(server);
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

process.on("message", async (message) => {
  if (message?.type === "counts") {
    process.send({ type: "counts", counts: Object.fromEntries(counts) });
  } else if (message?.type === "reset") {
    counts.clear();
    process.send({ type: "reset" });
  } else if (message?.type === "stop") {
    await socket.closeSocket();
    const { closeBullMQInfrastructure } = await import("../../src/config/bullmq.config.js");
    await closeBullMQInfrastructure();
    const { closeAppRedis } = await import("../../src/config/app-redis.js");
    await closeAppRedis();
    await db.closeDB().catch(() => {});
    process.exit(0);
  }
});

process.send({ type: "ready", port: server.address().port });
