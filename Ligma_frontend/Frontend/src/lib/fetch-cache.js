// Request bookkeeping for thunks that several mounted components ask for
// (dashboard header, workspace layout, settings page...). A thunk's
// `condition` skips the request while the same one is in flight or its last
// result is younger than `maxAgeMs`; `{ force: true }` always fetches.
export const DEFAULT_MAX_AGE_MS = 30_000;

export const isFresh = (entry, maxAgeMs = DEFAULT_MAX_AGE_MS, now = Date.now()) =>
  Boolean(entry) && (entry.status === "pending" || (entry.status === "fulfilled" && now - entry.at < maxAgeMs));

export const pendingEntry = () => ({ status: "pending", at: Date.now() });
export const fulfilledEntry = () => ({ status: "fulfilled", at: Date.now() });

// Thunk args may be a plain id or { <idKey>, force }.
export const readFetchArg = (arg, idKey) =>
  arg && typeof arg === "object" ? { id: arg[idKey], force: Boolean(arg.force) } : { id: arg, force: false };
