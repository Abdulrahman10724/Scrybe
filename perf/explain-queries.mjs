// Runs explain("executionStats") for the app's real queries against a seeded
// database (indexes created by the server's startup) and prints whether each
// one uses an index (IXSCAN) or scans the collection (COLLSCAN).
//
// Usage: node explain-queries.mjs [--md]
import { backendRequire } from "./lib/paths.mjs";
import { seed, startServer } from "./lib/harness.mjs";

const { MongoClient, ObjectId } = backendRequire("mongodb");

const server = await startServer({ PERF_REDIS: "0" });
const data = await seed(server.mongoUri);
const client = new MongoClient(server.mongoUri);
await client.connect();
const db = client.db();
const w = new ObjectId(data.workspaceId);
const u = new ObjectId(data.users[1].id);
const node = new ObjectId(data.nodeIds[3]);

// Extra docs so every collection that has a query below is non-empty.
await db.collection("invitations").insertOne({ workspaceId: w, email: "x@example.test", role: "Viewer", tokenHash: "h1", status: "Pending", expiresAt: new Date(Date.now() + 1e9), createdAt: new Date() });
const channel = await db.collection("channels").findOne({ workspaceId: w });
await db.collection("messages").insertOne({ workspaceId: w, channelId: channel._id, senderId: u, content: "hi", createdAt: new Date() });
await db.collection("zones").insertOne({ workspaceId: w, name: "Z", x: 0, y: 0, width: 10, height: 10, createdAt: new Date(), updatedAt: new Date() });

const QUERIES = [
  ["canvasNodes", "list nodes of a workspace", (c) => c.find({ workspaceId: w }).sort({ createdAt: 1 })],
  ["canvasNodes", "node by id", (c) => c.find({ _id: node })],
  ["tasks", "task board list", (c) => c.find({ workspaceId: w }).sort({ order: 1, priority: -1, createdAt: 1, _id: 1 })],
  ["tasks", "board filtered by status", (c) => c.find({ workspaceId: w, status: "To Do" }).sort({ createdAt: -1 })],
  ["tasks", "task for a node", (c) => c.find({ workspaceId: w, nodeId: node })],
  ["tasks", "subtasks of a task", (c) => c.find({ workspaceId: w, parentTaskId: node })],
  ["tasks", "tasks assigned to a member", (c) => c.find({ workspaceId: w, assigneeId: u })],
  ["eventLogs", "history page (newest first)", (c) => c.find({ workspaceId: w }).sort({ createdAt: -1, _id: -1 }).limit(100)],
  ["eventLogs", "events of one node", (c) => c.find({ workspaceId: w, nodeId: node }).sort({ createdAt: -1 })],
  ["workspaceMembers", "my workspaces (memberships of a user)", (c) => c.find({ userId: u })],
  ["workspaceMembers", "members of a workspace", (c) => c.find({ workspaceId: w }).sort({ joinedAt: 1 })],
  ["workspaceMembers", "access check (workspace + user)", (c) => c.find({ workspaceId: w, userId: u })],
  ["workspaces", "workspaces I own", (c) => c.find({ ownerId: new ObjectId(data.users[0].id) }).sort({ createdAt: -1 })],
  ["invitations", "invitation inbox", (c) => c.find({ email: "x@example.test", status: "Pending" }).sort({ createdAt: -1 })],
  ["invitations", "expire pending sweep", (c) => c.find({ status: "Pending", expiresAt: { $lt: new Date() } })],
  ["invitations", "invitation by token", (c) => c.find({ tokenHash: "h1" })],
  ["messages", "channel messages", (c) => c.find({ channelId: channel._id }).sort({ createdAt: -1 }).limit(50)],
  ["channels", "channels of a workspace", (c) => c.find({ workspaceId: w })],
  ["zones", "zones of a workspace", (c) => c.find({ workspaceId: w }).sort({ createdAt: 1 })],
  ["users", "login by email", (c) => c.find({ email: data.users[1].email })],
  ["sessions", "refresh by token hash", (c) => c.find({ tokenHash: "nope" })],
];

const planSummary = (plan) => {
  const stages = [];
  const walk = (p) => {
    if (!p) return;
    stages.push(p.indexName ? `${p.stage}(${p.indexName})` : p.stage);
    (p.inputStages || []).forEach(walk);
    walk(p.inputStage);
  };
  walk(plan);
  return stages;
};

const rows = [];
for (const [collection, label, build] of QUERIES) {
  const explain = await build(db.collection(collection)).explain("executionStats");
  const stages = planSummary(explain.queryPlanner.winningPlan.queryPlan || explain.queryPlanner.winningPlan);
  const stats = explain.executionStats;
  rows.push({
    collection,
    label,
    plan: stages.join(" <- "),
    collscan: stages.some((s) => s.startsWith("COLLSCAN")),
    inMemorySort: stages.includes("SORT"),
    returned: stats.nReturned,
    docsExamined: stats.totalDocsExamined,
    keysExamined: stats.totalKeysExamined,
  });
}

await client.close();
await server.stop();

if (process.argv.includes("--md")) {
  console.log("| Collection | Query | Plan | Returned | Docs examined |");
  console.log("| --- | --- | --- | ---: | ---: |");
  for (const r of rows) console.log(`| ${r.collection} | ${r.label} | \`${r.plan}\` | ${r.returned} | ${r.docsExamined} |`);
} else {
  console.table(rows.map(({ collection, label, plan, collscan, inMemorySort, returned, docsExamined }) => ({ collection, label, plan, collscan, inMemorySort, returned, docsExamined })));
}
const bad = rows.filter((r) => r.collscan);
if (bad.length) {
  console.error(`COLLSCAN in ${bad.length} quer${bad.length === 1 ? "y" : "ies"}`);
  process.exitCode = 1;
}
