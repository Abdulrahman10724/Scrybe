// While a node is dragged it is moved to a small dedicated layer, so each
// drag frame redraws one node instead of the whole nodes layer (Konva redraws
// a layer as a unit). It is put back at its old z-index when the drag ends.
const homes = new WeakMap(); // shape -> { layer, zIndex }

export const liftToDragLayer = (shape, dragLayer) => {
  if (!shape || !dragLayer || homes.has(shape)) return;
  const layer = shape.getLayer();
  if (!layer || layer === dragLayer) return;
  homes.set(shape, { layer, zIndex: shape.zIndex() });
  shape.moveTo(dragLayer);
  layer.batchDraw();
};

export const dropFromDragLayer = (shape) => {
  const home = shape && homes.get(shape);
  if (!home) return;
  homes.delete(shape);
  const dragLayer = shape.getLayer();
  shape.moveTo(home.layer);
  shape.zIndex(Math.min(home.zIndex, home.layer.getChildren().length - 1));
  home.layer.batchDraw();
  dragLayer?.batchDraw();
};
