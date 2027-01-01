import { DEFAULT_NODE_DATA, MIN_DIMENSIONS } from "../../components/canvas/canvasConfig";

const DRAG_THRESHOLD = 24;
export const DEFAULT_ZONE_SIZE = { width: 320, height: 220 };
export const MIN_ZONE_SIZE = { width: 220, height: 140 };

const SQUARE_TOOLS = new Set(["circle", "diamond", "triangle"]);

// Where a shape goes when drawn from `start` to `current`. The preview and
// the saved node both use this, so what you see is what you get. Without a
// real drag the shape gets its default size.
// `x`/`y` are what the node stores: the centre for circles, otherwise the
// top-left corner (or the start point of a line).
export function getDraftGeometry(tool, start, current = start) {
  const dx = current.x - start.x;
  const dy = current.y - start.y;

  if (tool === "line" || tool === "arrow") {
    const tooShort = Math.abs(dx) + Math.abs(dy) < 6;
    const fallback = DEFAULT_NODE_DATA[tool];
    return { x: start.x, y: start.y, dx: tooShort ? fallback.dx : dx, dy: tooShort ? fallback.dy : dy };
  }

  let width = Math.abs(dx);
  let height = Math.abs(dy);
  const isDrag = width >= DRAG_THRESHOLD || height >= DRAG_THRESHOLD;

  if (tool === "circle") {
    const radius = isDrag ? Math.max(width, height) / 2 : DEFAULT_NODE_DATA.circle.radius;
    return { x: (start.x + current.x) / 2, y: (start.y + current.y) / 2, radius, width: radius * 2, height: radius * 2 };
  }

  if (!isDrag) {
    const size = tool === "zone" ? DEFAULT_ZONE_SIZE : DEFAULT_NODE_DATA[tool];
    return { x: start.x, y: start.y, width: size.width, height: size.height };
  }

  const min = tool === "zone" ? MIN_ZONE_SIZE : MIN_DIMENSIONS[tool];
  width = Math.max(width, min.width);
  height = Math.max(height, min.height);
  if (SQUARE_TOOLS.has(tool)) width = height = Math.max(width, height);
  return { x: Math.min(start.x, current.x), y: Math.min(start.y, current.y), width, height };
}

export function getPolygonPoints(type, width, height) {
  return type === "diamond"
    ? [width / 2, 0, width, height / 2, width / 2, height, 0, height / 2]
    : [width / 2, 0, width, height, 0, height];
}

// Konva attributes for a draft, used to draw it and to update it on every
// pointer move without re-rendering.
export function getDraftAttrs(tool, geometry) {
  const { x, y, width, height } = geometry;
  switch (tool) {
    case "line":
    case "arrow":
      return { x, y, points: [0, 0, geometry.dx, geometry.dy] };
    case "circle":
      return { x, y, radius: geometry.radius };
    case "diamond":
    case "triangle":
      return { x, y, points: getPolygonPoints(tool, width, height) };
    default:
      return { x, y, width, height };
  }
}
