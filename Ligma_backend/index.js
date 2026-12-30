// Process entry point.
//
// RUN_API (default true)     Express REST API + Socket.IO on PORT.
// RUN_WORKERS (default true) BullMQ workers (classification, tasks, email,
//                            infrastructure checks, replay snapshots).
//
// Both default to true, so one process does everything (the current Render
// web service). To scale them separately run the API with RUN_WORKERS=false
// and one or more `npm run worker` processes (RUN_API=false), e.g. a Render
// web service plus a background worker sharing the same env.
import http from "http";
import dns from "node:dns";

import { closeBullMQInfrastructure, ensureBullMQConnection } from "./src/config/bullmq.config.js";
import config from "./src/config/env.config.js";
import connectDB, { closeDB } from "./src/config/db.config.js";
import { createApp } from "./src/app.js";
import { ensureAllIndexes } from "./src/models/indexes.js";
import { closeSocket, initSocket } from "./src/socket/socket.service.js";
import { closeAppRedis } from "./src/config/app-redis.js";
import logger from "./src/utils/logger.util.js";
import { enqueueInfrastructureCheckJob } from "./src/queues/infrastructure.queue.js";

dns.setDefaultResultOrder("ipv4first");

// One failed background promise must not disconnect every user.
process.on("unhandledRejection", (reason) => {
  logger.error("Unhandled promise rejection", { message: reason?.message || String(reason), stack: reason?.stack });
});

// Tracks whether this process runs background job workers. The API still
// serves requests without them: jobs wait in Redis for a worker process.
let backgroundJobsEnabled = false;
let server = null;
let retryTimer = null;
let isShuttingDown = false;

const startBackgroundJobs = async () => {
  if (!config.REDIS_ENABLED) {
    logger.warn("REDIS_ENABLED=false: background jobs disabled.");
    return false;
  }

  try {
    await ensureBullMQConnection("producer");
    await ensureBullMQConnection("worker");

    await import("./src/workers/classification.worker.js");
    await import("./src/workers/task.worker.js");
    await import("./src/workers/email.worker.js");
    await import("./src/workers/infrastructure.worker.js");
    await import("./src/workers/replay-snapshot.worker.js");

    backgroundJobsEnabled = true;
    logger.info("Background job workers started.");
    return true;
  } catch (error) {
    backgroundJobsEnabled = false;
    logger.error(`BullMQ/Redis unavailable, background jobs disabled: ${error.message}`);
    return false;
  }
};

const startWorkers = async () => {
  const started = await startBackgroundJobs();

  // If Redis wasn't ready at boot, keep retrying every 15s instead of
  // disabling job processing for the lifetime of the process.
  if (!started && config.REDIS_ENABLED) {
    retryTimer = setInterval(async () => {
      if (backgroundJobsEnabled || isShuttingDown) {
        clearInterval(retryTimer);
        return;
      }
      if (await startBackgroundJobs()) clearInterval(retryTimer);
    }, 15000);
    // A worker-only process must stay alive while it waits for Redis.
    if (config.RUN_API) retryTimer.unref();
  }
};

const startApi = async () => {
  const app = createApp({ isBackgroundJobsEnabled: () => backgroundJobsEnabled });
  server = http.createServer(app);
  // Keep idle keep-alive connections open longer than the platform load
  // balancer's idle timeout (Render: ~60s). If Node closed first, the LB could
  // reuse a socket Node is closing and the client would get a 502.
  server.keepAliveTimeout = 70 * 1000;
  server.headersTimeout = 75 * 1000;

  initSocket(server);

  await new Promise((resolve) => server.listen(config.PORT, resolve));
  logger.info(`Scrybe API listening on port ${config.PORT} (${config.NODE_ENV})`);
};

const start = async () => {
  if (!config.RUN_API && !config.RUN_WORKERS) {
    logger.error("RUN_API and RUN_WORKERS are both false: nothing to run.");
    process.exit(1);
  }

  await connectDB();
  logger.info(`Connected to MongoDB at ${config.MONGODB_URI.replace(/:[^:@]+@/, ":***@")}`);
  // Once per process, before accepting requests (never in request paths).
  await ensureAllIndexes();

  if (config.RUN_WORKERS) await startWorkers();
  if (config.RUN_API) await startApi();

  logger.info(`Process roles: api=${config.RUN_API} workers=${config.RUN_WORKERS}`);

  if (backgroundJobsEnabled) {
    await enqueueInfrastructureCheckJob({ source: "startup" }).catch((error) => {
      logger.warn("infrastructure check job enqueue failed", { message: error?.message });
    });
  }
};

// Stops accepting work, lets in-flight HTTP requests and BullMQ jobs finish
// (worker.close() waits for active jobs), then closes Redis and MongoDB.
const shutdown = async (signal) => {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;
  logger.info(`Received ${signal}; starting graceful shutdown.`);
  clearInterval(retryTimer);

  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }

  await Promise.allSettled([closeSocket(), closeBullMQInfrastructure(), closeAppRedis()]);
  await closeDB().catch(() => {});

  logger.info("Graceful shutdown complete.");
  process.exit(0);
};

process.once("SIGINT", () => {
  void shutdown("SIGINT");
});

process.once("SIGTERM", () => {
  void shutdown("SIGTERM");
});

start().catch((error) => {
  logger.error("Failed to start", { message: error?.message });
  process.exit(1);
});
