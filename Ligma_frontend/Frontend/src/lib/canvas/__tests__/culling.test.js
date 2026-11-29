import { describe, expect, it } from "vitest";
import { cullNodes, getVisibleRect, intersects } from "../culling";

const bounds = (node) => (node.w ? { x: node.x, y: node.y, width: node.w, height: node.h } : null);

describe("viewport culling", () => {
  it("computes the visible rect in canvas coordinates, with margin", () => {
    expect(getVisibleRect({ x: 0, y: 0, scale: 1 }, { width: 1000, height: 500 }, 0)).toEqual({
      x: -0,
      y: -0,
      width: 1000,
      height: 500,
    });
    // Panned right by 200px and zoomed to 2x: the left edge is at canvas x=-100.
    expect(getVisibleRect({ x: 200, y: 0, scale: 2 }, { width: 1000, height: 500 }, 0)).toEqual({
      x: -100,
      y: -0,
      width: 500,
      height: 250,
    });
    expect(getVisibleRect({ x: 0, y: 0, scale: 1 }, { width: 100, height: 100 }, 0.5)).toEqual({
      x: -50,
      y: -50,
      width: 200,
      height: 200,
    });
  });

  it("intersects is strict on touching edges", () => {
    const rect = { x: 0, y: 0, width: 10, height: 10 };
    expect(intersects({ x: 5, y: 5, width: 10, height: 10 }, rect)).toBe(true);
    expect(intersects({ x: 10, y: 0, width: 5, height: 5 }, rect)).toBe(false);
  });

  it("keeps visible nodes, nodes without bounds and kept ids, in order", () => {
    const nodes = [
      { id: "in", x: 10, y: 10, w: 50, h: 50 },
      { id: "far", x: 5000, y: 5000, w: 50, h: 50 },
      { id: "nobounds", x: 9999, y: 9999 },
      { id: "selected-far", x: -5000, y: 0, w: 10, h: 10 },
      { id: "edge", x: 990, y: 490, w: 50, h: 50 },
    ];
    const rect = getVisibleRect({ x: 0, y: 0, scale: 1 }, { width: 1000, height: 500 }, 0);
    expect(cullNodes(nodes, rect, bounds, ["selected-far"]).map((n) => n.id)).toEqual([
      "in",
      "nobounds",
      "selected-far",
      "edge",
    ]);
  });

  it("mounts a small share of a 500-node board at 100% zoom", () => {
    const nodes = Array.from({ length: 500 }, (_, i) => ({
      id: String(i),
      x: (i % 25) * 240,
      y: Math.floor(i / 25) * 200,
      w: 200,
      h: 160,
    }));
    const rect = getVisibleRect({ x: 0, y: 0, scale: 1 }, { width: 1440, height: 900 });
    const visible = cullNodes(nodes, rect, bounds);
    expect(visible.length).toBeLessThan(100);
    expect(visible.length).toBeGreaterThan(0);
  });
});
