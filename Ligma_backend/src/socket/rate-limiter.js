// Per-socket token buckets for high-frequency client events. Excess events
// are dropped silently; a socket that keeps flooding after being throttled
// is disconnected.

const EVENT_CLASSES = {
  // ~60/s per event name, with a short burst allowance: cursor and each
  // live canvas manipulation event.
  realtime: { ratePerSecond: 60, burst: 120 },
  // ~10/s per event name: typing indicators.
  typing: { ratePerSecond: 10, burst: 20 },
};

const EVENT_TO_CLASS = {
  "workspace:cursor": "realtime",
  "canvas:drag": "realtime",
  "canvas:resize": "realtime",
  "canvas:rotate": "realtime",
  "canvas:data": "realtime",
  "canvas:text": "realtime",
  "canvas:draft": "realtime",
  "chat:typing": "typing",
  "canvas:editing": "typing",
  "canvas:editing-stop": "typing",
  "canvas:editing-list": "typing",
  "chat:stopped-typing": "typing",
};

// Disconnect after this many dropped events inside the window.
const ABUSE_WINDOW_MS = 10 * 1000;
const ABUSE_DROP_THRESHOLD = 600;

const createBucket = ({ ratePerSecond, burst }, now) => ({ tokens: burst, capacity: burst, ratePerSecond, updatedAt: now });

const take = (bucket, now) => {
  const elapsedSeconds = (now - bucket.updatedAt) / 1000;
  bucket.tokens = Math.min(bucket.capacity, bucket.tokens + elapsedSeconds * bucket.ratePerSecond);
  bucket.updatedAt = now;
  if (bucket.tokens >= 1) {
    bucket.tokens -= 1;
    return true;
  }
  return false;
};

// Returns a Socket.IO per-socket middleware (socket.use). Calling next()
// lets the packet through; not calling it drops the event silently.
const createSocketRateLimiter = (socket, { now = () => Date.now(), onAbuse } = {}) => {
  const buckets = new Map();
  let drops = [];

  return (packet, next) => {
    const eventName = packet?.[0];
    const eventClass = EVENT_TO_CLASS[eventName];
    if (!eventClass) return next();

    // One bucket per event name: a client dragging at 30Hz also sends its
    // cursor at 30Hz, and those must not starve each other.
    const time = now();
    if (!buckets.has(eventName)) buckets.set(eventName, createBucket(EVENT_CLASSES[eventClass], time));

    if (take(buckets.get(eventName), time)) return next();

    drops.push(time);
    drops = drops.filter((at) => time - at < ABUSE_WINDOW_MS);
    if (drops.length >= ABUSE_DROP_THRESHOLD) {
      onAbuse?.(socket, packet[0]);
      socket.disconnect(true);
    }
    return undefined;
  };
};

export { EVENT_CLASSES, EVENT_TO_CLASS, ABUSE_DROP_THRESHOLD, ABUSE_WINDOW_MS, createSocketRateLimiter };
