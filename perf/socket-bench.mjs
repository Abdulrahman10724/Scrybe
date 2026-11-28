// Realtime load: N clients in one workspace, each emitting canvas:drag (its
// own node) and workspace:cursor at HZ for SECONDS. Measures end-to-end relay
// latency (sender emit -> other clients receive, same clock, localhost),
// delivery ratio, server CPU, and MongoDB commands per second on the server.
//
// Usage: node socket-bench.mjs [--clients 20] [--hz 30] [--seconds 30] [--json out.json]
import { io } from "socket.io-client";
import { writeFileSync } from "node:fs";
import { arg, login, percentile, seed, startServer, sumCommands } from "./lib/harness.mjs";

const CLIENTS = Number(arg("clients", 20));
const HZ = Number(arg("hz", 30));
const SECONDS = Number(arg("seconds", 30));

const server = await startServer();
const data = await seed(server.mongoUri);
const tokens = await Promise.all(data.users.map((user) => login(server.baseUrl, user.email)));

const connect = (token) =>
  new Promise((resolve, reject) => {
    const socket = io(server.baseUrl, {
      auth: { token },
      transports: ["websocket"],
      reconnection: false,
      forceNew: true,
      extraHeaders: { Origin: "http://localhost:5173" },
    });
    socket.once("connect", () => resolve(socket));
    socket.once("connect_error", reject);
  });

// Clients spread over the members (some users have two tabs, like real use).
// The owner is excluded so every client is a Contributor.
const sockets = [];
for (let i = 0; i < CLIENTS; i += 1) {
  const socket = await connect(tokens[1 + (i % (tokens.length - 1))]);
  await new Promise((resolve) => socket.emit("workspace:join", { workspaceId: data.workspaceId }, resolve));
  sockets.push(socket);
}

const nodeOwner = new Map(sockets.map((_, i) => [data.nodeIds[i], i]));
const sentDrag = sockets.map(() => new Map());
const sentCursor = sockets.map(() => new Map());
const dragLatency = [];
const cursorLatency = [];
let dragReceived = 0;
let cursorReceived = 0;
let lastReceiveAt = performance.now();

sockets.forEach((socket) => {
  socket.on("canvas:drag", ({ nodeId, x }) => {
    const sender = nodeOwner.get(nodeId);
    const at = sentDrag[sender]?.get(x);
    lastReceiveAt = performance.now();
    if (at !== undefined) {
      dragLatency.push(performance.now() - at);
      dragReceived += 1;
    }
  });
  socket.on("workspace:cursor", ({ x, y }) => {
    const at = sentCursor[y]?.get(x);
    lastReceiveAt = performance.now();
    if (at !== undefined) {
      cursorLatency.push(performance.now() - at);
      cursorReceived += 1;
    }
  });
});

// Warm-up: 2 seconds of traffic, then reset the server counters.
const run = (seconds, record) =>
  new Promise((resolve) => {
    let seq = record ? 1000 : 0;
    const interval = setInterval(() => {
      seq += 1;
      sockets.forEach((socket, i) => {
        const now = performance.now();
        if (record) {
          sentDrag[i].set(seq, now);
          sentCursor[i].set(seq, now);
        }
        socket.emit("canvas:drag", { workspaceId: data.workspaceId, nodeId: data.nodeIds[i], x: seq, y: 10 });
        socket.emit("workspace:cursor", { workspaceId: data.workspaceId, x: seq, y: i });
      });
    }, 1000 / HZ);
    setTimeout(() => {
      clearInterval(interval);
      resolve(seq);
    }, seconds * 1000);
  });

await run(2, false);
await new Promise((resolve) => setTimeout(resolve, 500));
dragLatency.length = 0;
cursorLatency.length = 0;
dragReceived = 0;
cursorReceived = 0;
await server.reset();

const loadStart = performance.now();
await run(SECONDS, true);
const loadSeconds = (performance.now() - loadStart) / 1000;
// Drain: a server that can't keep up queues relays; wait until nothing has
// arrived for 2s (max 90s) so backlog latency is measured, not dropped.
const drainStart = performance.now();
while (performance.now() - lastReceiveAt < 2000 && performance.now() - drainStart < 90000) {
  await new Promise((resolve) => setTimeout(resolve, 250));
}
const drainSeconds = Number(((performance.now() - drainStart) / 1000 - 2).toFixed(1));
const stats = await server.stats();
const elapsedSeconds = loadSeconds;

const sentPerType = sentDrag.reduce((n, m) => n + m.size, 0);
const expected = sentPerType * (CLIENTS - 1);
const summarize = (samples) => {
  const sorted = [...samples].sort((a, b) => a - b);
  return {
    p50: Number(percentile(sorted, 50)?.toFixed(1)),
    p95: Number(percentile(sorted, 95)?.toFixed(1)),
    p99: Number(percentile(sorted, 99)?.toFixed(1)),
  };
};

const result = {
  clients: CLIENTS,
  hz: HZ,
  seconds: SECONDS,
  eventsEmittedPerSecond: Math.round((sentPerType * 2) / SECONDS),
  backlogDrainSeconds: Math.max(drainSeconds, 0),
  dragLatencyMs: summarize(dragLatency),
  cursorLatencyMs: summarize(cursorLatency),
  dragDeliveredPercent: Number(((dragReceived / expected) * 100).toFixed(1)),
  cursorDeliveredPercent: Number(((cursorReceived / expected) * 100).toFixed(1)),
  serverCpuPercent: Math.round(stats.cpuPercent),
  serverRssMb: Math.round(stats.rssMb),
  // Commands issued during the load window plus the drain, per second of load.
  mongoCommandsPerSecond: Number((sumCommands(stats.commands) / elapsedSeconds).toFixed(1)),
  mongoCommandsByType: stats.commands,
};
console.log(JSON.stringify(result, null, 2));

sockets.forEach((socket) => socket.close());
await server.stop();
const out = arg("json");
if (out) writeFileSync(out, JSON.stringify(result, null, 2));
