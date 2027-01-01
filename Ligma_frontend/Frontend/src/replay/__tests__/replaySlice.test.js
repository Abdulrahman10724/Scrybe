import { configureStore } from "@reduxjs/toolkit";
import { beforeEach, describe, expect, it, vi } from "vitest";

// A fake server with no snapshots yet: every `at` window starts at event 0.
const TOTAL = 1730;
const PAGE = 500;
const events = Array.from({ length: TOTAL }, (_, i) => ({ id: `e${i}`, eventType: "NOOP", createdAt: new Date(i).toISOString() }));
const calls = [];
const windowFrom = (start, limit) => {
  const slice = events.slice(start, start + limit);
  return {
    total: TOTAL,
    startIndex: start,
    baseState: start === 0 ? { nodes: {}, tasks: {} } : undefined,
    events: slice,
    nextCursor: start + slice.length < TOTAL ? `c${start + slice.length}` : null,
  };
};

vi.mock("../replay.service", () => ({
  fetchReplayWindow: vi.fn(async (_workspaceId, { at, after, from, limit = PAGE } = {}) => {
    calls.push(after ? `after:${from}` : `at:${at}`);
    return after ? windowFrom(from, limit) : windowFrom(0, limit);
  }),
}));

const { default: replayReducer, openReplay, openReplayAtEnd, seekToIndex, seekToEnd } = await import("../replaySlice");

const makeStore = async () => {
  const store = configureStore({ reducer: { replay: replayReducer } });
  await store.dispatch(openReplay("w1"));
  return store;
};

beforeEach(() => {
  calls.length = 0;
});

describe("replay seek without snapshots", () => {
  it("jump to end walks window by window to the last event", async () => {
    const store = await makeStore();
    await store.dispatch(seekToEnd());
    const replay = store.getState().replay;
    expect(replay.index).toBe(TOTAL - 1);
    expect(replay.events.at(-1).id).toBe(`e${TOTAL - 1}`);
    expect(calls).toEqual(["at:-1", "at:1729", "after:500", "after:1000", "after:1500"]);
  });

  it("the History page opens at the last event", async () => {
    const store = configureStore({ reducer: { replay: replayReducer } });
    await store.dispatch(openReplayAtEnd("w1"));
    expect(store.getState().replay).toMatchObject({ status: "ready", index: TOTAL - 1, isPlaying: false });
  });

  it("a seek inside the loaded window loads nothing", async () => {
    const store = await makeStore();
    await store.dispatch(seekToIndex(300));
    expect(store.getState().replay.index).toBe(300);
    expect(calls).toEqual(["at:-1"]);
  });

  it("stops at the target, not at the end of its window", async () => {
    const store = await makeStore();
    await store.dispatch(seekToIndex(1200));
    const replay = store.getState().replay;
    expect(replay.index).toBe(1200);
    expect(replay.windowStart).toBe(1000);
  });
});
