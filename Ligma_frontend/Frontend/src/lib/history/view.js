// Where the notes sit, and how to show all of them on the replay's mat.
const SIDE_MARGIN = 40;

export function getNodeBox({ type, x, y, data = {} }) {
  if (type === "arrow" || type === "line") {
    const dx = data.dx ?? 150;
    const dy = data.dy ?? 0;
    return { left: x + Math.min(0, dx), top: y + Math.min(0, dy), right: x + Math.max(0, dx), bottom: y + Math.max(0, dy) };
  }
  const width = data.width || data.radius * 2 || 160;
  const height = data.height || data.radius * 2 || 120;
  return { left: x, top: y, right: x + width, bottom: y + height };
}

function getBounds(nodes) {
  const boxes = nodes.map(getNodeBox);
  return {
    left: Math.min(...boxes.map((box) => box.left)),
    top: Math.min(...boxes.map((box) => box.top)),
    right: Math.max(...boxes.map((box) => box.right)),
    bottom: Math.max(...boxes.map((box) => box.bottom)),
  };
}

// How much of the mat the clock and the tape with its flags cover.
export const getInset = ({ width }) => (width < 640 ? { top: 168, bottom: 300 } : { top: 164, bottom: 232 });

export function fitView(nodes, { width, height }, { top, bottom }) {
  const freeHeight = Math.max(1, height - top - bottom);
  const center = { x: width / 2, y: top + freeHeight / 2 };
  if (nodes.length === 0) return { ...center, scale: 1 };
  const box = getBounds(nodes);
  const scale = Math.min(
    1,
    Math.max(1, width - SIDE_MARGIN * 2) / Math.max(1, box.right - box.left),
    freeHeight / Math.max(1, box.bottom - box.top),
  );
  return {
    x: center.x - ((box.left + box.right) / 2) * scale,
    y: center.y - ((box.top + box.bottom) / 2) * scale,
    scale,
  };
}

export function isInView(nodes, view, { width, height }, { top, bottom }) {
  if (nodes.length === 0) return true;
  const box = getBounds(nodes);
  return (
    box.left * view.scale + view.x >= 0 &&
    box.right * view.scale + view.x <= width &&
    box.top * view.scale + view.y >= top - 1 &&
    box.bottom * view.scale + view.y <= height - bottom + 1
  );
}
