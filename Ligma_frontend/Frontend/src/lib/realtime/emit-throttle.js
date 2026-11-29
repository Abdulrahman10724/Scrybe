const defaultSchedule = (fn) => requestAnimationFrame(fn);
const defaultCancel = (handle) => cancelAnimationFrame(handle);
const defaultNow = () => performance.now();

// Per-key throttle for outgoing realtime events (drag, resize, cursor).
// - At most one send per key every `interval` ms (33 ms ≈ 30 Hz), checked on
//   animation frames, so sends line up with what the user sees.
// - The latest value wins: intermediate positions are dropped, not queued.
// - `final(key, payload)` sends right away and drops anything pending for
//   that key, so the last position always arrives and arrives last.
export const createEmitThrottle = (
  send,
  { interval = 33, now = defaultNow, schedule = defaultSchedule, cancel = defaultCancel } = {},
) => {
  const pending = new Map(); // key -> payload
  const lastSent = new Map(); // key -> timestamp
  let handle = null;

  const tick = () => {
    handle = null;
    const time = now();
    for (const [key, payload] of pending) {
      if (time - (lastSent.get(key) ?? -Infinity) >= interval) {
        pending.delete(key);
        lastSent.set(key, time);
        send(payload);
      }
    }
    if (pending.size) handle = schedule(tick);
  };

  return {
    push(key, payload) {
      pending.set(key, payload);
      if (handle === null) handle = schedule(tick);
    },
    final(key, payload) {
      pending.delete(key);
      lastSent.set(key, now());
      send(payload);
    },
    cancel() {
      if (handle !== null) cancel(handle);
      handle = null;
      pending.clear();
    },
    get pendingCount() {
      return pending.size;
    },
  };
};

export default createEmitThrottle;
