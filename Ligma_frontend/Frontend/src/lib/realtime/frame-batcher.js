const defaultSchedule = (fn) => requestAnimationFrame(fn);
const defaultCancel = (handle) => cancelAnimationFrame(handle);

// Collects items and hands them to `flush(items)` once per animation frame:
// 20 collaborators dragging at 30 Hz become one store update per frame
// instead of ~600 a second. `flush()` runs it now (used before an event that
// must not be overtaken by older queued updates, e.g. a node replacement).
export const createFrameBatcher = (onFlush, { schedule = defaultSchedule, cancel = defaultCancel } = {}) => {
  let queue = [];
  let handle = null;

  const run = () => {
    handle = null;
    const items = queue;
    queue = [];
    if (items.length) onFlush(items);
  };

  return {
    push(item) {
      queue.push(item);
      if (handle === null) handle = schedule(run);
    },
    flush() {
      if (handle !== null) cancel(handle);
      run();
    },
    cancel() {
      if (handle !== null) cancel(handle);
      handle = null;
      queue = [];
    },
    get size() {
      return queue.length;
    },
  };
};

// Merges queued node updates ({ nodeId, x?, y?, patch? }) into one entry per
// node, in arrival order: later positions win, data patches are merged.
export const mergeNodeUpdates = (updates) => {
  const byNode = new Map();
  for (const update of updates) {
    if (!update?.nodeId) continue;
    const current = byNode.get(update.nodeId) || { nodeId: update.nodeId };
    if (typeof update.x === "number" && typeof update.y === "number") {
      current.x = update.x;
      current.y = update.y;
    }
    if (update.patch) current.patch = { ...(current.patch || {}), ...update.patch };
    byNode.set(update.nodeId, current);
  }
  return [...byNode.values()];
};

export default createFrameBatcher;
