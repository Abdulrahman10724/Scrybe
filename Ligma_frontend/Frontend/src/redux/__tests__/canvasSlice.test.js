import { configureStore } from "@reduxjs/toolkit";
import { describe, expect, it } from "vitest";
import canvasReducer, {
  applyNodeUpdatesLocally,
  clearCanvas,
  fetchCanvasNodes,
  removeNodeLocally,
  selectAllCanvasNodes,
  selectCanvasNodeById,
  selectCanvasNodeEntities,
  updateNodePositionLocally,
  upsertNodeLocally,
} from "../canvasSlice";

const node = (id, extra = {}) => ({ id, type: "sticky", x: 0, y: 0, data: { text: id }, ...extra });

const storeWith = (nodes) => {
  const store = configureStore({ reducer: { canvas: canvasReducer } });
  store.dispatch({ type: fetchCanvasNodes.fulfilled.type, payload: { data: { nodes } } });
  return store;
};

describe("canvas node selectors", () => {
  it("selects all nodes in load order, by id and as an entity map", () => {
    const store = storeWith([node("a"), node("b"), node("c")]);
    const state = store.getState();
    expect(selectAllCanvasNodes(state).map((n) => n.id)).toEqual(["a", "b", "c"]);
    expect(selectCanvasNodeById(state, "b").data.text).toBe("b");
    expect(Object.keys(selectCanvasNodeEntities(state))).toEqual(["a", "b", "c"]);
    expect(selectCanvasNodeById(state, "missing")).toBeUndefined();
  });

  it("a change to one node keeps the other nodes' references (per-node re-render)", () => {
    const store = storeWith([node("a"), node("b")]);
    const before = store.getState();
    store.dispatch(updateNodePositionLocally({ nodeId: "a", x: 10, y: 20 }));
    const after = store.getState();
    expect(selectCanvasNodeById(after, "a")).not.toBe(selectCanvasNodeById(before, "a"));
    expect(selectCanvasNodeById(after, "a")).toMatchObject({ x: 10, y: 20 });
    expect(selectCanvasNodeById(after, "b")).toBe(selectCanvasNodeById(before, "b"));
  });

  it("selectAllCanvasNodes is memoised between unrelated store updates", () => {
    const store = storeWith([node("a")]);
    const first = selectAllCanvasNodes(store.getState());
    store.dispatch({ type: "canvas/setCanvasConnectionError", payload: null });
    expect(selectAllCanvasNodes(store.getState())).toBe(first);
  });

  it("applyNodeUpdatesLocally applies a frame of updates in one action", () => {
    const store = storeWith([node("a"), node("b"), node("c")]);
    const before = store.getState();
    store.dispatch(
      applyNodeUpdatesLocally([
        { nodeId: "a", x: 5, y: 6 },
        { nodeId: "b", patch: { fill: "red" } },
        { nodeId: "gone", x: 1, y: 1 }, // deleted meanwhile: ignored
      ]),
    );
    const state = store.getState();
    expect(selectCanvasNodeById(state, "a")).toMatchObject({ x: 5, y: 6 });
    expect(selectCanvasNodeById(state, "b").data).toEqual({ text: "b", fill: "red" });
    expect(selectCanvasNodeById(state, "c")).toBe(selectCanvasNodeById(before, "c"));
    expect(selectAllCanvasNodes(state)).toHaveLength(3);
  });

  it("upsert merges, remove and clear delete", () => {
    const store = storeWith([node("a", { x: 1 })]);
    store.dispatch(upsertNodeLocally({ id: "a", y: 9 }));
    expect(selectCanvasNodeById(store.getState(), "a")).toMatchObject({ x: 1, y: 9, type: "sticky" });
    store.dispatch(upsertNodeLocally(node("b")));
    store.dispatch(removeNodeLocally("a"));
    expect(selectAllCanvasNodes(store.getState()).map((n) => n.id)).toEqual(["b"]);
    store.dispatch(clearCanvas());
    expect(selectAllCanvasNodes(store.getState())).toEqual([]);
  });
});
