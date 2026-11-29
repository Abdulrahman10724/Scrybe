// One-off: build replay snapshots for every existing workspace. Only
// inserts into eventSnapshots; the event log is not modified. Safe to rerun
// (continues from each workspace's latest snapshot).
//
//   MONGODB_URI="mongodb+srv://..." node tools/backfillReplaySnapshots.js
import { connectDB, closeDB, getCollection } from "../src/config/db.config.js";
import { ensureEventSnapshotIndexes, buildSnapshots } from "../src/services/replay-snapshot.service.js";

await connectDB();
await ensureEventSnapshotIndexes();

const workspaces = await getCollection("workspaces").find({}, { projection: { _id: 1 } }).toArray();
let total = 0;
for (const { _id } of workspaces) {
  const started = Date.now();
  const { created, eventCount } = await buildSnapshots(_id.toString());
  total += created;
  console.log(`${_id}: ${eventCount} events, ${created} new snapshots (${Date.now() - started}ms)`);
}
console.log(`done: ${total} snapshots for ${workspaces.length} workspaces`);
await closeDB();
process.exit(0);
