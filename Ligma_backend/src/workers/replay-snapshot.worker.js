import { Worker } from "bullmq";

import config from "../config/env.config.js";
import { buildBullMQWorkerOptions, registerBullMQWorker } from "../config/bullmq.config.js";
import { REPLAY_SNAPSHOT_QUEUE_NAME } from "../queues/replay-snapshot.queue.js";
import { findWorkspaceById } from "../models/workspace.model.js";
import { buildSnapshots } from "../services/replay-snapshot.service.js";
import logger from "../utils/logger.util.js";

let worker;

const processReplaySnapshotJob = async (job) => {
  const { workspaceId } = job.data || {};
  if (!workspaceId || !(await findWorkspaceById(workspaceId))) {
    return { skipped: "workspace-deleted" };
  }
  return buildSnapshots(workspaceId);
};

const createReplaySnapshotWorker = () => {
  if (worker) return worker;
  worker = registerBullMQWorker(
    new Worker(REPLAY_SNAPSHOT_QUEUE_NAME, processReplaySnapshotJob, buildBullMQWorkerOptions("replay-snapshots")),
  );
  worker.on("failed", (job, error) => logger.error("replay-snapshot.worker: failed", { jobId: job?.id, message: error?.message }));
  worker.on("error", (error) => logger.error(`replay-snapshot.worker: error ${error.message}`));
  return worker;
};

if (config.REDIS_ENABLED) {
  createReplaySnapshotWorker();
}

export { processReplaySnapshotJob, createReplaySnapshotWorker };
