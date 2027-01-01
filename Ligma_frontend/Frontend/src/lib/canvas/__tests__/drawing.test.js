import { describe, expect, it } from "vitest";
import { getDraftAttrs, getDraftGeometry } from "../draft-geometry";
import { inkOnMat, isTransparentFill } from "../ink";
import { fitNoteFontSize, getNoteTilt, getPaperFill, isPlaceholderText } from "../note-paper";
import { getGridSteps } from "../mat";

const p = (x, y) => ({ x, y });

describe("getDraftGeometry", () => {
  it("places a default-size note on a click", () => {
    expect(getDraftGeometry("sticky", p(50, 60))).toEqual({ x: 50, y: 60, width: 200, height: 160 });
  });

  it("uses the dragged box in any direction", () => {
    expect(getDraftGeometry("sticky", p(400, 300), p(100, 100))).toEqual({ x: 100, y: 100, width: 300, height: 200 });
  });

  it("never makes a note too small to read", () => {
    expect(getDraftGeometry("sticky", p(0, 0), p(30, 5))).toMatchObject({ width: 140, height: 110 });
  });

  it("keeps a dragged circle where it was drawn", () => {
    expect(getDraftGeometry("circle", p(100, 100), p(200, 200))).toMatchObject({ x: 150, y: 150, radius: 50 });
  });

  it("keeps diamonds and triangles square", () => {
    expect(getDraftGeometry("diamond", p(0, 0), p(100, 60))).toMatchObject({ width: 100, height: 100 });
  });

  it("draws zones by dragging, with a minimum size", () => {
    expect(getDraftGeometry("zone", p(0, 0), p(500, 400))).toEqual({ x: 0, y: 0, width: 500, height: 400 });
    expect(getDraftGeometry("zone", p(0, 0), p(40, 40))).toMatchObject({ width: 220, height: 140 });
    expect(getDraftGeometry("zone", p(5, 5))).toMatchObject({ width: 320, height: 220 });
  });

  it("gives a line its direction", () => {
    expect(getDraftGeometry("line", p(10, 10), p(0, 40))).toEqual({ x: 10, y: 10, dx: -10, dy: 30 });
  });
});

it("gives Konva the attributes of each draft", () => {
  const attrs = (tool) => getDraftAttrs(tool, getDraftGeometry(tool, p(0, 0), p(200, 100)));
  expect(attrs("sticky")).toEqual({ x: 0, y: 0, width: 200, height: 110 });
  expect(attrs("circle")).toEqual({ x: 100, y: 50, radius: 100 });
  expect(attrs("arrow")).toEqual({ x: 0, y: 0, points: [0, 0, 200, 100] });
});

describe("inkOnMat", () => {
  it("turns dark ink light and leaves light ink alone", () => {
    expect(inkOnMat("#000000")).toBe("#f2f2f2");
    expect(inkOnMat("#ffffff")).toBe("#ffffff");
  });

  it("keeps the hue of colours that are too dark", () => {
    const red = inkOnMat("#e03131");
    expect(red).not.toBe("#e03131");
    expect(parseInt(red.slice(1, 3), 16)).toBeGreaterThan(parseInt(red.slice(3, 5), 16));
  });

  it("passes through what is not a hex colour", () => {
    expect(inkOnMat("rgba(0,0,0,0)")).toBe("rgba(0,0,0,0)");
    expect(inkOnMat(undefined)).toBe(undefined);
    expect(isTransparentFill("rgba(0,0,0,0)")).toBe(true);
  });
});

describe("note paper", () => {
  it("shrinks long text", () => {
    expect(fitNoteFontSize("Short", 200, 160)).toBe(18);
    expect(fitNoteFontSize("word ".repeat(60), 200, 160)).toBe(13);
  });

  it("gives the same small tilt every time", () => {
    expect(getNoteTilt("abc")).toBe(getNoteTilt("abc"));
    expect(Math.abs(getNoteTilt("6b356f3f67ce85f5cd4aa930"))).toBeLessThanOrEqual(1.8);
  });

  it("keeps a colour someone picked", () => {
    expect(getPaperFill("#a5d8ff")).toBe("#a5d8ff");
    expect(getPaperFill("#FEF3C7")).toBe("#FFD84A");
    expect(getPaperFill("rgba(0,0,0,0)")).toBe("#FDFDFB");
  });

  it("knows the starter text", () => {
    expect(isPlaceholderText("New note")).toBe(true);
    expect(isPlaceholderText("New notes")).toBe(false);
  });
});

it("drops fine grid lines when zoomed out", () => {
  expect(getGridSteps(1)).toEqual({ fine: 24, bold: 120 });
  expect(getGridSteps(0.1)).toEqual({ fine: null, bold: 120 });
  expect(getGridSteps(0.05).bold).toBe(600);
});
