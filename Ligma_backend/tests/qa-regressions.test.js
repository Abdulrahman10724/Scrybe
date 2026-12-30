// Regression tests for the bugs found in the December 2026 QA pass.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { ObjectId } from "mongodb";

import { startHarness, stopHarness } from "./helpers/harness.js";
import { addMember, bearer, connectSocket, createWorkspace, emitAck, registerUser, sleep, waitForEvent } from "./helpers/fixtures.js";

let ctx;
let owner;
let member;
let viewer;
let workspace;
let base;

before(async () => {
  ctx = await startHarness();
  owner = await registerUser(ctx.app, ctx.db);
  member = await registerUser(ctx.app, ctx.db);
  viewer = await registerUser(ctx.app, ctx.db);
  workspace = await createWorkspace(ctx.app, owner.token);
  base = `/api/v1/workspaces/${workspace.id}`;
  await addMember(ctx.db, workspace.id, member.user.id, "Contributor");
  await addMember(ctx.db, workspace.id, viewer.user.id, "Viewer");
});
after(stopHarness);

const api = (method, path, user = owner, body = undefined) =>
  request(ctx.app)[method](`${base}${path}`).set(bearer(user.token)).send(body);

const EVENTS = [
  "workspace:join", "workspace:leave", "workspace:cursor", "canvas:drag", "canvas:resize", "canvas:data", "canvas:text",
  "canvas:rotate", "canvas:draft", "canvas:editing", "canvas:editing-list", "canvas:editing-stop",
  "chat:join-channel", "chat:leave-channel", "chat:typing", "chat:stopped-typing",
];

test("malformed socket payloads never crash the server", async () => {
  const rejections = [];
  const onRejection = (reason) => rejections.push(reason);
  process.on("unhandledRejection", onRejection);
  try {
    for (const event of EVENTS) {
      const socket = await connectSocket(member.token);
      for (const payload of [null, "text", 5, [], { workspaceId: {} }, { workspaceId: null, nodeId: 1, channelId: {} }]) {
        socket.emit(event, payload);
        socket.emit(event, payload, "not-a-function");
      }
      await sleep(40);
      socket.close();
    }
    await sleep(200);
  } finally {
    process.off("unhandledRejection", onRejection);
  }
  assert.deepEqual(rejections, []);
  const socket = await connectSocket(member.token);
  assert.equal((await emitAck(socket, "workspace:join", { workspaceId: workspace.id })).success, true);
  socket.close();
});

test("private channel events only reach users who may see the channel", async () => {
  const [ownerSocket, viewerSocket] = await Promise.all([connectSocket(owner.token), connectSocket(viewer.token)]);
  await Promise.all([ownerSocket, viewerSocket].map((s) => emitAck(s, "workspace:join", { workspaceId: workspace.id })));

  const leaked = [];
  viewerSocket.onAny((event) => event.startsWith("chat:") && leaked.push(event));

  const created = await api("post", "/chat/channels", owner, { name: "secret", visibility: "private" });
  const secret = created.body.data.channel.id;
  const received = waitForEvent(ownerSocket, "chat:message", 2000);
  const message = await api("post", `/chat/channels/${secret}/messages`, owner, { content: "TOP SECRET" });
  const messagePath = `/chat/channels/${secret}/messages/${message.body.data.message.id}`;
  await api("patch", messagePath, owner, { content: "STILL SECRET" });
  await api("delete", messagePath);
  assert.equal((await received)?.message.content, "TOP SECRET");
  await sleep(200);
  assert.deepEqual(leaked, []);

  // Public channels still reach everyone.
  const publicEvent = waitForEvent(viewerSocket, "chat:message", 2000);
  const channels = (await api("get", "/chat/channels", viewer)).body.data.channels;
  assert.ok(channels.some((c) => c.name === "announcements"), "announcements is visible to members");
  await api("post", `/chat/channels/${channels[0].id}/messages`, owner, { content: "hello" });
  assert.equal((await publicEvent)?.message.content, "hello");
  ownerSocket.close();
  viewerSocket.close();
});

test("chat rejects blank edits, edits of deleted messages and bad workspace ids; allows Urdu names", async () => {
  const channel = (await api("post", "/chat/channels", owner, { name: "اردو چینل" })).body.data.channel;
  assert.ok(channel?.id);
  const { id } = (await api("post", `/chat/channels/${channel.id}/messages`, owner, { content: "hi" })).body.data.message;
  const path = `/chat/channels/${channel.id}/messages/${id}`;
  assert.equal((await api("patch", path, owner, { content: "    " })).status, 400);
  assert.equal((await api("delete", path)).status, 200);
  assert.equal((await api("patch", path, owner, { content: "zombie" })).status, 409);
  for (const route of ["chat/channels", "zones"]) {
    const res = await request(ctx.app).get(`/api/v1/workspaces/abc/${route}`).set(bearer(owner.token));
    assert.equal(res.status, 400, route);
  }
});

test("task input is validated and the status is kept", async () => {
  const outsider = await registerUser(ctx.app, ctx.db);
  const bad = [
    { title: "   " },
    { title: "x".repeat(501) },
    { title: "t", dueDate: "not-a-date" },
    { title: "t", assigneeId: "abc" },
    { title: "t", assigneeId: outsider.user.id },
    { title: "t", parentTaskId: new ObjectId().toString() },
    { title: "t", status: "Nope" },
  ];
  for (const body of bad) {
    const res = await api("post", "/tasks", owner, body);
    assert.equal(res.status, 400, JSON.stringify(body).slice(0, 80));
    assert.doesNotMatch(res.body.message, /[[{]|BSON/, "plain text message");
  }

  const task = (await api("post", "/tasks", owner, { title: " Ship it ", status: "In Progress", assigneeId: owner.user.id })).body.data;
  assert.equal(task.title, "Ship it");
  assert.equal(task.status, "In Progress");

  const decision = (await api("post", "/tasks", owner, { title: "Use Redis", type: "Decision" })).body.data;
  assert.equal(decision.status, null);
  const renamed = (await api("put", `/tasks/${decision.id}`, owner, { title: "Use Mongo" })).body.data;
  assert.equal(renamed.type, "Decision", "renaming keeps the type");
  const converted = (await api("put", `/tasks/${decision.id}`, owner, { type: "Action" })).body.data;
  assert.equal(converted.status, "To Do");
});

test("deleting a task deletes every level of its subtasks", async () => {
  const ids = [];
  for (let level = 0; level < 3; level += 1) {
    const body = { title: `Level ${level}`, parentTaskId: ids.at(-1) };
    ids.push((await api("post", "/tasks", owner, body)).body.data.id);
  }
  const other = (await api("post", "/tasks", owner, { title: "Unrelated" })).body.data.id;
  await api("delete", `/tasks/${ids[0]}`);
  const left = await ctx.db.collection("tasks").find({ _id: { $in: [...ids, other].map((id) => new ObjectId(id)) } }).toArray();
  assert.deepEqual(left.map((task) => task._id.toString()), [other]);
});

test("task history records real previous values and deletions", async () => {
  const task = (await api("post", "/tasks", owner, { title: "Before" })).body.data;
  await api("put", `/tasks/${task.id}`, owner, { title: "After" });
  await api("delete", `/tasks/${task.id}`);
  const logs = await ctx.db.collection("eventLogs").find({ taskId: new ObjectId(task.id) }).sort({ _id: 1 }).toArray();
  assert.deepEqual(logs.map((l) => l.eventType), ["TASK_CREATED", "TASK_UPDATED", "TASK_DELETED"]);
  assert.equal(logs[1].payload.previousFields.title, "Before");
  assert.equal(logs[1].payload.nextFields.title, "After");
});

test("the owner cannot be invited to, or listed twice in, their own workspace", async () => {
  assert.equal((await api("post", "/invitations", owner, { email: owner.email, role: "Viewer" })).status, 409);
  await addMember(ctx.db, workspace.id, owner.user.id, "Viewer");
  const { members } = (await api("get", "/members")).body.data;
  assert.equal(members.filter((m) => m.userId === owner.user.id).length, 1);
  await ctx.db.collection("workspaceMembers").deleteOne({ userId: new ObjectId(owner.user.id) });
});

test("hiding a workspace is personal, and updates keep the owner's role", async () => {
  const list = async (user, path = "") =>
    (await request(ctx.app).get(`/api/v1/workspaces${path}`).set(bearer(user.token))).body.data.workspaces.map((w) => w.id);

  assert.equal((await api("patch", "/hide", member)).status, 200);
  assert.deepEqual(await list(member), []);
  assert.deepEqual(await list(member, "/hidden"), [workspace.id]);
  assert.deepEqual(await list(owner), [workspace.id]);
  await api("patch", "/unhide", member);
  assert.deepEqual(await list(member), [workspace.id]);

  // Workspaces hidden before this change carry the old shared flag.
  await ctx.db.collection("workspaces").updateOne({ _id: new ObjectId(workspace.id) }, { $set: { hidden: true } });
  assert.deepEqual(await list(owner), []);
  assert.deepEqual(await list(member), [workspace.id]);
  const shown = await api("patch", "/unhide", owner);
  assert.equal(shown.body.data.workspace.hidden, false);
  assert.equal("hiddenBy" in shown.body.data.workspace, false);
  assert.deepEqual(await list(owner), [workspace.id]);

  const outsider = await registerUser(ctx.app, ctx.db);
  assert.equal((await api("patch", "/hide", outsider)).status, 404);
  const updated = await api("patch", "", owner, { title: "Renamed" });
  assert.equal(updated.body.data.workspace.currentUserRole, "Lead");
});

test("auth input: blank passwords and non-string verification tokens are rejected", async () => {
  const register = await request(ctx.app)
    .post("/api/v1/auth/register")
    .send({ name: "Blank", email: "blank@example.com", password: "        " });
  assert.equal(register.status, 400);
  for (const body of [{ token: 123 }, { token: {} }, {}]) {
    assert.equal((await request(ctx.app).post("/api/v1/auth/verify-email").send(body)).status, 400);
  }
});
