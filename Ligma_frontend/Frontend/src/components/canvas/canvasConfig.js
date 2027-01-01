// Constants and pure helpers shared by the canvas page, hooks and layers.
// Default data payloads for each node type
export const DEFAULT_NODE_DATA = {
  sticky: {
    color: "yellow",
    fill: "#FFD84A",
    text: "New note",
    textColor: "#14211E",
    width: 200,
    height: 160,
  },
  text: {
    text: "Text block",
    fontSize: 16,
    color: "#18181B",
    width: 180,
    height: 48,
  },
  rectangle: {
    width: 160,
    height: 100,
    fill: "rgba(0,0,0,0)",
    stroke: "#000000",
    label: "",
  },
  circle: { radius: 60, fill: "rgba(0,0,0,0)", stroke: "#000000", label: "" },
  arrow: { dx: 150, dy: 0, color: "#0F766E", label: "" },
  diamond: {
    width: 160,
    height: 160,
    fill: "rgba(0,0,0,0)",
    stroke: "#000000",
    label: "",
  },
  triangle: {
    width: 160,
    height: 160,
    fill: "rgba(0,0,0,0)",
    stroke: "#000000",
    label: "",
  },
  line: { dx: 150, dy: 0, color: "#0F766E", label: "" },
};

export const MIN_DIMENSIONS = {
  sticky: { width: 140, height: 110, maxAspect: 2.2 },
  text: { width: 100, height: 32 },
  rectangle: { width: 40, height: 32 },
  circle: { width: 40, height: 40 },
  diamond: { width: 40, height: 40 },
  triangle: { width: 40, height: 40 },
};

export const RESIZABLE_NODE_TYPES = new Set([
  "sticky",
  "text",
  "rectangle",
  "circle",
  "diamond",
  "triangle",
]);

export const NODE_TEXT_KEYS = {
  sticky: "text",
  text: "text",
  rectangle: "label",
  circle: "label",
  arrow: "label",
  diamond: "label",
  triangle: "label",
  line: "label",
};

export const SNAP_ANGLE_THRESHOLD = 6;

 // degrees

export function snapArrowVector(dx, dy, shiftHeld) {
  const distance = Math.hypot(dx, dy);
  if (distance < 4) return { dx, dy };

  const degrees = (Math.atan2(dy, dx) * 180) / Math.PI;
  // Shift dabaya ho toh 45° increments par snap karo, warna sirf horizontal/vertical ke paas
  const snapAngles = shiftHeld
    ? [-180, -135, -90, -45, 0, 45, 90, 135, 180]
    : [-180, -90, 0, 90, 180];

  for (const snapDeg of snapAngles) {
    if (Math.abs(degrees - snapDeg) <= SNAP_ANGLE_THRESHOLD) {
      const rad = (snapDeg * Math.PI) / 180;
      return { dx: Math.cos(rad) * distance, dy: Math.sin(rad) * distance };
    }
  }
  return { dx, dy };
}
