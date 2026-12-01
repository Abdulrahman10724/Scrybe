import { ObjectId } from "mongodb";

import config from "../config/env.config.js";
import { getCollection } from "../config/db.config.js";
import { countEventLogs, encodeEventCursor, listEventPage, sanitizeEventLog } from "../models/event-log.model.js";
import { applyEvent, createEmptyReplayState } from "../replay/replay-engine.js";
import logger from "../utils/logger.util.js";
import { createIndexSafe } from "../models/index-util.js";

// Replay snapshots: the replay state ({ nodes, tasks }) after every
// REPLAY_SNAPSHOT_EVERY events, so seeking to event N loads the nearest
// snapshot at or before N plus at most SNAPSHOT_EVERY - 1 events, instead of
// replaying from the start. The event log itself stays append-only.
//
// eventSnapshots: { workspaceId, eventCount, lastEventCursor, state, createdAt }
//   eventCount      number of events (in (createdAt, _id) order) folded in
//   lastEventCursor cursor of the last of those events (see event-log.model)
//
// State is built with src/replay/replay-engine.js, a byte-identical copy of
// the frontend's ReplayEngine.js (tests/replay-snapshots.test.js checks).

const COLLECTION = "eventSnapshots";
const READ_BATCH = 1000;

const snapshots = () => getCollection(COLLECTION);

const ensureEventSnapshotIndexes = async () => {
  await createIndexSafe(snapshots(), { workspaceId: 1, eventCount: -1 }, { unique: true });
};

const toReplayEvent = (doc) => sanitizeEventLog(doc);

const findSnapshotAtOrBefore = async (workspaceId, eventCount) =>
  snapshots().findOne(
    { workspaceId: new ObjectId(workspaceId), eventCount: { $lte: eventCount } },
    { sort: { eventCount: -1 } },
  );

const findLatestSnapshot = async (workspaceId) =>
  snapshots().findOne({ workspaceId: new ObjectId(workspaceId) }, { sort: { eventCount: -1 } });

// Folds every event not covered yet and stores a snapshot at each multiple
// of `every`. Idempotent: rerunning continues from the latest snapshot, and
// the unique { workspaceId, eventCount } index rejects duplicates.
const buildSnapshots = async (workspaceId, { every = config.REPLAY_SNAPSHOT_EVERY } = {}) => {
  const latest = await findLatestSnapshot(workspaceId);
  let state = latest?.state || createEmptyReplayState();
  let count = latest?.eventCount || 0;
  let cursor = latest?.lastEventCursor || null;
  let created = 0;

  for (;;) {
    const page = await listEventPage(workspaceId, { limit: READ_BATCH, cursor, direction: "asc" });
    if (!page.events.length) break;

    for (const doc of page.events) {
      state = applyEvent(state, toReplayEvent(doc));
      count += 1;
      if (count % every === 0) {
        try {
          await snapshots().insertOne({
            workspaceId: new ObjectId(workspaceId),
            eventCount: count,
            lastEventCursor: encodeEventCursor(doc),
            // JSON form: what clients receive (no undefined, ISO dates).
            state: JSON.parse(JSON.stringify(state)),
            createdAt: new Date(),
          });
          created += 1;
        } catch (error) {
          if (error?.code !== 11000) throw error; // another run stored it first
        }
      }
    }

    if (!page.nextCursor) break;
    cursor = page.nextCursor;
  }

  if (created) logger.debug(`replay snapshots: ${created} new for workspace ${workspaceId} (events: ${count})`);
  return { created, eventCount: count };
};

// The replay window behind GET /workspaces/:id/replay/window.
//   at=N    : nearest snapshot covering events [0..k) with k <= N + 1, then
//             up to `limit` events after it (enough to reach N when
//             snapshots are current, since k > N - every).
//   after=c : continue forward after cursor c (no base state).
const getReplayWindow = async (workspaceId, { at = -1, after = null, from = 0, limit = 500 }) => {
  const total = await countEventLogs(workspaceId);

  if (after) {
    const page = await listEventPage(workspaceId, { limit, cursor: after, direction: "asc" });
    return { total, startIndex: from, baseState: null, events: page.events.map(toReplayEvent), nextCursor: page.nextCursor };
  }

  const target = Math.max(-1, Math.min(at, total - 1));
  const snapshot = target >= 0 ? await findSnapshotAtOrBefore(workspaceId, target + 1) : null;
  const page = await listEventPage(workspaceId, { limit, cursor: snapshot?.lastEventCursor || null, direction: "asc" });
  return {
    total,
    startIndex: snapshot?.eventCount || 0,
    baseState: snapshot?.state || createEmptyReplayState(),
    events: page.events.map(toReplayEvent),
    nextCursor: page.nextCursor,
  };
};

export {
  COLLECTION as EVENT_SNAPSHOTS_COLLECTION,
  ensureEventSnapshotIndexes,
  buildSnapshots,
  getReplayWindow,
  findSnapshotAtOrBefore,
};
