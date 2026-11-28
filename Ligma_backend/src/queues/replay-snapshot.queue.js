import { Queue } from "bullmq";

import { buildBullMQQueueOptions, registerBullMQQueue } from "../config/bullmq.config.js";

const REPLAY_SNAPSHOT_QUEUE_NAME = "replay-snapshots";

let queue;

const getReplaySnapshotQueue = () => {
  if (!queue) {
    queue = registerBullMQQueue(new Queue(REPLAY_SNAPSHOT_QUEUE_NAME, buildBullMQQueueOptions()));
  }
  return queue;
};

// Called after every appended event. Deduplicated per workspace for 30s
// (one job folds every new event), delayed 5s so bursts coalesce.
const enqueueReplaySnapshotJob = async (workspaceId) =>
  getReplaySnapshotQueue().add(
    "build-snapshots",
    { workspaceId },
    { delay: 5000, deduplication: { id: `replay-snapshots-${workspaceId}`, ttl: 30000 } },
  );

export { REPLAY_SNAPSHOT_QUEUE_NAME, getReplaySnapshotQueue, enqueueReplaySnapshotJob };
