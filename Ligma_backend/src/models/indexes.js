import { getDb } from "../config/db.config.js";
import logger from "../utils/logger.util.js";
import { ensureUserIndexes } from "./user.model.js";
import { ensureWorkspaceIndexes } from "./workspace.model.js";
import { ensureWorkspaceMemberIndexes } from "./workspace-member.model.js";
import { ensureCanvasNodeIndexes } from "./canvas-node.model.js";
import { ensureTaskIndexes } from "./task.model.js";
import { ensureEventLogIndexes } from "./event-log.model.js";
import { ensureInvitationIndexes } from "./invitation.model.js";
import { ensureChannelIndexes } from "./channel.model.js";
import { ensureMessageIndexes } from "./message.model.js";
import { ensureZoneIndexes } from "./zone.model.js";
import { ensureSessionIndexes } from "./session.model.js";
import { ensureEventSnapshotIndexes } from "../services/replay-snapshot.service.js";

// Indexes replaced by the compound indexes in task.model.js. They were
// low-selectivity single-field indexes that every write had to maintain.
const OBSOLETE_INDEXES = {
  tasks: ["workspaceId_1", "nodeId_1", "parentTaskId_1", "assigneeId_1", "status_1", "priority_1", "createdAt_-1"],
};

const dropObsoleteIndexes = async () => {
  const db = getDb();
  for (const [collection, names] of Object.entries(OBSOLETE_INDEXES)) {
    for (const name of names) {
      try {
        await db.collection(collection).dropIndex(name);
        logger.info(`dropped obsolete index ${collection}.${name}`);
      } catch (error) {
        // IndexNotFound / NamespaceNotFound: already gone or new database.
        if (![26, 27].includes(error?.code)) throw error;
      }
    }
  }
};

// Creates every index once at startup (index.js, before listen). Index
// creation used to run inside request handlers (~47 call sites), adding
// createIndexes round-trips to ordinary reads. See
// Ligma_docs/database-indexes.md for each index and the query it serves.
const ensureAllIndexes = async () => {
  const started = Date.now();
  await dropObsoleteIndexes();
  await Promise.all([
    ensureUserIndexes(),
    ensureWorkspaceIndexes(),
    ensureWorkspaceMemberIndexes(),
    ensureCanvasNodeIndexes(),
    ensureTaskIndexes(),
    ensureEventLogIndexes(),
    ensureInvitationIndexes(),
    ensureChannelIndexes(),
    ensureMessageIndexes(),
    ensureZoneIndexes(),
    ensureSessionIndexes(),
    ensureEventSnapshotIndexes(),
  ]);
  logger.info(`indexes ready in ${Date.now() - started}ms`);
};

export { ensureAllIndexes, OBSOLETE_INDEXES };
