// Nodes saved before the strict node-data schema (PR #1) can carry keys the
// schema does not know. The canvas sends a node's whole `data` back on every
// edit, so such a key must not block editing the node; a client must still
// not be able to add new unknown keys.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { ObjectId } from "mongodb";

import { startHarness, stopHarness } from "./helpers/harness.js";
import { addMember, bearer, connectSocket, createWorkspace, emitAck, registerUser, waitForEvent } from "./helpers/fixtures.js";

let ctx;
before(async () => {
  ctx = await startHarness();
});
after(stopHarness);

const setup = async () => {
  const alice = await registerUser(ctx.app, ctx.db, { name: "Alice" });
  const workspace = await createWorkspace(ctx.app, alice.token);
  const created = await request(ctx.app)
    .post(`/api/v1/workspaces/${workspace.id}/canvas/nodes`)
    .set(bearer(alice.token))
    .send({ type: "sticky", x: 0, y: 0, data: { text: "Old note", fill: "#FEF3C7" } });
  assert.equal(created.status, 201);
  const node = created.body.data.node;
  // As stored by an older version of the app.
  await ctx.db
    .collection("canvasNodes")
    .updateOne({ _id: new ObjectId(node.id) }, { $set: { "data.stroke": "#A1A1AA", "data.legacyZ": 3 } });
  const url = `/api/v1/workspaces/${workspace.id}/canvas/nodes/${node.id}`;
  return { alice, workspace, url, nodeId: node.id };
};

test("editing the text of a node that has legacy data keys saves", async () => {
  const s = await setup();
  const stored = { text: "Old note", fill: "#FEF3C7", stroke: "#A1A1AA", legacyZ: 3 };

  // What the canvas sends: the whole data object with the new text.
  const res = await request(ctx.app)
    .patch(s.url)
    .set(bearer(s.alice.token))
    .send({ data: { ...stored, text: "New text" }, expectedTextVersion: 0 });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.data.node.data.text, "New text");
  // Legacy keys are kept as they were.
  assert.equal(res.body.data.node.data.stroke, "#A1A1AA");
  assert.equal(res.body.data.node.data.legacyZ, 3);

  // Resize sends the whole data too.
  const resized = await request(ctx.app)
    .patch(s.url)
    .set(bearer(s.alice.token))
    .send({ data: { ...stored, text: "New text", width: 260, height: 180 } });
  assert.equal(resized.status, 200, JSON.stringify(resized.body));
  assert.equal(resized.body.data.node.data.width, 260);
});

test("new unknown keys and invalid changed values are still rejected", async () => {
  const s = await setup();
  const stored = { text: "Old note", fill: "#FEF3C7", stroke: "#A1A1AA", legacyZ: 3 };

  const injected = await request(ctx.app)
    .patch(s.url)
    .set(bearer(s.alice.token))
    .send({ data: { ...stored, onclick: "alert(1)" } });
  assert.equal(injected.status, 400);

  // A legacy key may be kept, not changed to something the schema refuses.
  const changedLegacy = await request(ctx.app)
    .patch(s.url)
    .set(bearer(s.alice.token))
    .send({ data: { ...stored, legacyZ: 4 } });
  assert.equal(changedLegacy.status, 400);

  const badColor = await request(ctx.app)
    .patch(s.url)
    .set(bearer(s.alice.token))
    .send({ data: { ...stored, fill: "url(javascript:alert(1))" } });
  assert.equal(badColor.status, 400);

  const tooBig = await request(ctx.app)
    .patch(s.url)
    .set(bearer(s.alice.token))
    .send({ data: { ...stored, text: "x".repeat(40 * 1024) } });
  assert.equal(tooBig.status, 400);

  const after = await ctx.db.collection("canvasNodes").findOne({ _id: new ObjectId(s.nodeId) });
  assert.deepEqual(after.data, stored, "nothing was written");
});

test("live resize of a node with legacy keys is relayed without them", async (t) => {
  const s = await setup();
  const bob = await registerUser(ctx.app, ctx.db, { name: "Bob" });
  await addMember(ctx.db, s.workspace.id, bob.user.id, "Contributor");
  const sender = await connectSocket(s.alice.token);
  const receiver = await connectSocket(bob.token);
  t.after(() => [sender, receiver].forEach((socket) => socket.close()));
  for (const socket of [sender, receiver]) await emitAck(socket, "workspace:join", { workspaceId: s.workspace.id });

  const data = { text: "Old note", fill: "#FEF3C7", stroke: "#A1A1AA", legacyZ: 3, width: 240, height: 170 };
  const relayed = waitForEvent(receiver, "canvas:resize", 1500);
  sender.emit("canvas:resize", { workspaceId: s.workspace.id, nodeId: s.nodeId, x: 4, y: 5, data });
  const event = await relayed;
  assert.ok(event, "resize relayed");
  assert.deepEqual(event.data, { text: "Old note", fill: "#FEF3C7", width: 240, height: 170 });

  // Known keys with invalid values still stop the relay.
  const dropped = waitForEvent(receiver, "canvas:resize", 300);
  sender.emit("canvas:resize", { workspaceId: s.workspace.id, nodeId: s.nodeId, x: 4, y: 5, data: { ...data, width: -5 } });
  assert.equal(await dropped, null);
});
