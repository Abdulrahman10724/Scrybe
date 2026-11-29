import { describe, expect, it } from "vitest";
import { createFrameBatcher, mergeNodeUpdates } from "../frame-batcher";

const createFrames = () => {
  let frames = [];
  let nextId = 1;
  return {
    schedule: (fn) => {
      const id = nextId++;
      frames.push({ id, fn });
      return id;
    },
    cancel: (id) => {
      frames = frames.filter((frame) => frame.id !== id);
    },
    run() {
      const due = frames;
      frames = [];
      due.forEach((frame) => frame.fn());
    },
    get count() {
      return frames.length;
    },
  };
};

describe("createFrameBatcher", () => {
  it("delivers everything pushed in a frame as one batch", () => {
    const frames = createFrames();
    const batches = [];
    const batcher = createFrameBatcher((items) => batches.push(items), frames);
    for (let i = 0; i < 20; i += 1) batcher.push(i);
    expect(frames.count).toBe(1); // one frame scheduled, not 20
    frames.run();
    expect(batches).toEqual([[...Array(20).keys()]]);
  });

  it("starts a new batch for the next frame", () => {
    const frames = createFrames();
    const batches = [];
    const batcher = createFrameBatcher((items) => batches.push(items), frames);
    batcher.push("a");
    frames.run();
    batcher.push("b");
    frames.run();
    expect(batches).toEqual([["a"], ["b"]]);
  });

  it("flush() delivers now and cancels the scheduled frame", () => {
    const frames = createFrames();
    const batches = [];
    const batcher = createFrameBatcher((items) => batches.push(items), frames);
    batcher.push("a");
    batcher.flush();
    expect(batches).toEqual([["a"]]);
    expect(frames.count).toBe(0);
    batcher.flush(); // nothing queued: no empty batch
    expect(batches).toEqual([["a"]]);
  });

  it("cancel() drops queued items", () => {
    const frames = createFrames();
    const batches = [];
    const batcher = createFrameBatcher((items) => batches.push(items), frames);
    batcher.push("a");
    batcher.cancel();
    frames.run();
    expect(batches).toEqual([]);
    expect(batcher.size).toBe(0);
  });
});

describe("mergeNodeUpdates", () => {
  it("keeps one entry per node with the latest position", () => {
    expect(
      mergeNodeUpdates([
        { nodeId: "a", x: 1, y: 1 },
        { nodeId: "b", x: 5, y: 5 },
        { nodeId: "a", x: 2, y: 3 },
      ]),
    ).toEqual([
      { nodeId: "a", x: 2, y: 3 },
      { nodeId: "b", x: 5, y: 5 },
    ]);
  });

  it("merges data patches and keeps a position sent earlier in the frame", () => {
    expect(
      mergeNodeUpdates([
        { nodeId: "a", x: 1, y: 2 },
        { nodeId: "a", patch: { fill: "red" } },
        { nodeId: "a", patch: { text: "hi" } },
      ]),
    ).toEqual([{ nodeId: "a", x: 1, y: 2, patch: { fill: "red", text: "hi" } }]);
  });

  it("ignores updates without a node id and incomplete positions", () => {
    expect(mergeNodeUpdates([{ x: 1, y: 1 }, { nodeId: "a", x: 1 }, null])).toEqual([{ nodeId: "a" }]);
  });
});
