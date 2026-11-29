// Viewport culling: only nodes that intersect the visible area (plus a
// margin, so panning a little does not pop nodes in) are mounted in Konva.
// With 500 nodes most of the board is off-screen at 100% zoom, and Konva
// draws and hit-tests every mounted shape on each redraw.

// Visible rectangle in canvas coordinates. `margin` is a fraction of the
// screen size added on every side.
export const getVisibleRect = (viewport, dimensions, margin = 0.5) => {
  const scale = viewport.scale || 1;
  const width = dimensions.width / scale;
  const height = dimensions.height / scale;
  return {
    x: -viewport.x / scale - width * margin,
    y: -viewport.y / scale - height * margin,
    width: width * (1 + margin * 2),
    height: height * (1 + margin * 2),
  };
};

export const intersects = (a, b) =>
  a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;

// Keeps the input order (z-order). Nodes without bounds and ids in `keepIds`
// (selected, being edited, being dragged) are always kept.
export const cullNodes = (nodes, rect, getBounds, keepIds = []) => {
  const keep = new Set(keepIds);
  return nodes.filter((node) => {
    if (keep.has(node.id)) return true;
    const bounds = getBounds(node);
    return !bounds || intersects(bounds, rect);
  });
};
