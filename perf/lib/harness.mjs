import { fork } from "node:child_process";
import path from "node:path";
import { PERF_DIR, backendRequire } from "./paths.mjs";

const { MongoClient, ObjectId } = backendRequire("mongodb");
const bcrypt = backendRequire("bcryptjs");

export const PASSWORD = "perf-password-123";

let instanceCounter = 0;

// Forks lib/server.mjs. `mongoUri` lets a second instance share the first
// instance's database (multi-instance scenarios).
export const startServer = (env = {}) =>
  new Promise((resolve, reject) => {
    instanceCounter += 1;
    const child = fork(path.join(PERF_DIR, "lib", "server.mjs"), [], {
      env: { ...process.env, ...env },
      stdio: ["ignore", "inherit", "inherit", "ipc"],
    });
    const request = (type) =>
      new Promise((res) => {
        const expected = type === "reset" ? "reset-ok" : type;
        const onMessage = (message) => {
          if (message?.type === expected) {
            child.off("message", onMessage);
            res(message);
          }
        };
        child.on("message", onMessage);
        child.send({ type });
      });
    child.once("message", (message) => {
      if (message?.type !== "ready") return reject(new Error("server failed to start"));
      resolve({
        port: message.port,
        mongoUri: message.mongoUri,
        baseUrl: `http://127.0.0.1:${message.port}`,
        reset: () => request("reset"),
        stats: () => request("stats"),
        stop: () =>
          new Promise((res) => {
            child.once("exit", res);
            child.send({ type: "stop" });
          }),
      });
    });
    child.once("exit", (code) => code && reject(new Error(`server exited with ${code}`)));
  });

const COLORS = ["#FEF3C7", "#DBEAFE", "#DCFCE7", "#FCE7F3"];
const EVENT_TYPES = ["NODE_MOVED", "NODE_UPDATED", "NODE_RESIZED", "TASK_UPDATED", "NODE_CREATED"];

// Default: 1 workspace, 500 nodes, 300 tasks, 5,000 events, 10 members (+ owner).
export const seed = async (mongoUri, { nodes = 500, tasks = 300, events = 5000, members = 10 } = {}) => {
  const client = new MongoClient(mongoUri);
  await client.connect();
  const db = client.db();
  const now = Date.now();
  const hash = bcrypt.hashSync(PASSWORD, 4); // low cost: the bench measures the API, not bcrypt

  const users = Array.from({ length: members + 1 }, (_, i) => ({
    _id: new ObjectId(),
    name: i === 0 ? "Perf Owner" : `Perf Member ${i}`,
    email: `perf-${i}@example.test`,
    password: hash,
    emailVerified: true,
    tokenVersion: 0,
    createdAt: new Date(now),
    updatedAt: new Date(now),
  }));
  await db.collection("users").insertMany(users);
  const owner = users[0];

  const workspaceId = new ObjectId();
  await db.collection("workspaces").insertOne({
    _id: workspaceId,
    title: "Perf Workspace",
    description: "",
    ownerId: owner._id,
    createdAt: new Date(now),
    updatedAt: new Date(now),
  });
  await db.collection("workspaceMembers").insertMany(
    users.slice(1).map((user) => ({
      workspaceId,
      userId: user._id,
      role: "Contributor",
      joinedAt: new Date(now),
      createdAt: new Date(now),
      updatedAt: new Date(now),
    })),
  );
  await db.collection("channels").insertOne({
    workspaceId,
    name: "general",
    visibility: "public",
    createdBy: owner._id,
    createdAt: new Date(now),
    updatedAt: new Date(now),
  });

  const nodeDocs = Array.from({ length: nodes }, (_, i) => ({
    _id: new ObjectId(),
    workspaceId,
    createdById: owner._id,
    type: "sticky",
    x: (i % 25) * 240,
    y: Math.floor(i / 25) * 200,
    data: { text: `Note ${i}`, color: "yellow", fill: COLORS[i % COLORS.length], textColor: "#18181B", width: 200, height: 160 },
    locked: false,
    lockedBy: null,
    lockedAt: null,
    allowedUserIds: [],
    aiClassification: null,
    parentNodeId: null,
    createdAt: new Date(now - (nodes - i) * 1000),
    updatedAt: new Date(now - (nodes - i) * 1000),
  }));
  await db.collection("canvasNodes").insertMany(nodeDocs);

  await db.collection("tasks").insertMany(
    Array.from({ length: tasks }, (_, i) => ({
      workspaceId,
      nodeId: i < nodes ? nodeDocs[i]._id : null,
      parentTaskId: null,
      title: `Task ${i}`,
      description: "",
      type: ["Action", "Decision", "Question", "Information"][i % 4],
      status: i % 4 === 0 ? ["To Do", "In Progress", "Completed"][i % 3] : null,
      assigneeId: users[1 + (i % members)]._id,
      dueDate: null,
      priority: ["Low", "Medium", "High", null][i % 4],
      order: i,
      metadata: {},
      createdAt: new Date(now - i * 1000),
      updatedAt: new Date(now - i * 1000),
    })),
  );

  const eventDocs = Array.from({ length: events }, (_, i) => {
    const node = nodeDocs[i % nodes];
    return {
      workspaceId,
      userId: users[i % users.length]._id,
      eventType: EVENT_TYPES[i % EVENT_TYPES.length],
      nodeId: node._id,
      taskId: null,
      payload: { previousPosition: { x: node.x, y: node.y }, nextPosition: { x: node.x + 1, y: node.y + 1 } },
      createdAt: new Date(now - (events - i) * 500),
    };
  });
  for (let i = 0; i < eventDocs.length; i += 1000) {
    await db.collection("eventLogs").insertMany(eventDocs.slice(i, i + 1000));
  }

  await client.close();
  return {
    workspaceId: workspaceId.toString(),
    users: users.map((user) => ({ id: user._id.toString(), email: user.email })),
    nodeIds: nodeDocs.map((node) => node._id.toString()),
  };
};

let loginIp = 0;
export const login = async (baseUrl, email) => {
  loginIp += 1;
  const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Forwarded-For": `10.250.${(loginIp >> 8) & 255}.${loginIp & 255}` },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  const body = await res.json();
  if (!body?.data?.token) throw new Error(`login failed for ${email}: ${res.status} ${JSON.stringify(body)}`);
  return body.data.token;
};

export const percentile = (sorted, p) => {
  if (!sorted.length) return null;
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, index)];
};

export const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};

export const sumCommands = (commands) => Object.values(commands || {}).reduce((a, b) => a + b, 0);
