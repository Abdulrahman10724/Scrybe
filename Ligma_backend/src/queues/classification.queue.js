import { Queue } from "bullmq";

import { buildBullMQQueueOptions, registerBullMQQueue } from "../config/bullmq.config.js";
import { classificationJobSchema } from "../jobs/classification.job.js";

const CLASSIFICATION_QUEUE_NAME = "ai-classification";

let classificationQueue;

const getClassificationQueue = () => {
  if (!classificationQueue) {
    classificationQueue = registerBullMQQueue(
      new Queue(
        CLASSIFICATION_QUEUE_NAME,
        buildBullMQQueueOptions({
          // AI classification failures (missing/invalid API key, OpenRouter
          // down) shouldn't retry 5x with long exponential backoff per
          // keystroke — that floods the queue and delays real jobs.
          defaultJobOptions: {
            attempts: 2,
            backoff: { type: "exponential", delay: 5000 },
          },
        })
      )
    );
  }

  return classificationQueue;
};

// Debounce per node: every text change re-enqueues with the same
// deduplication id; while the job is still delayed its data is replaced by
// the latest change and the delay restarts, so typing a note produces one
// classification of the final text (after DEBOUNCE_MS of quiet).
const DEBOUNCE_MS = 2000;

const enqueueClassificationJob = async (jobData) => {
  const payload = classificationJobSchema.parse(jobData);
  return getClassificationQueue().add("classify-node", payload, {
    delay: DEBOUNCE_MS,
    deduplication: { id: `classify-${payload.nodeId}`, ttl: DEBOUNCE_MS, extend: true, replace: true },
  });
};

export { CLASSIFICATION_QUEUE_NAME, DEBOUNCE_MS, getClassificationQueue, enqueueClassificationJob };

export default getClassificationQueue;