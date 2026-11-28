import { useCallback } from "react";
import { Layer, Shape } from "react-konva";

// Background grid (non-interactive), drawn as one Shape with a single path
// instead of one Konva Line per grid line (~100 nodes at 1440x900).
export default function GridLayer({ gridLines, gridColor, viewport }) {
  const drawGrid = useCallback(
    (context, shape) => {
      context.beginPath();
      for (const line of gridLines) {
        const [x1, y1, x2, y2] = line.points;
        context.moveTo(x1, y1);
        context.lineTo(x2, y2);
      }
      context.strokeShape(shape);
    },
    [gridLines],
  );

  return (
    <Layer listening={false}>
      <Shape
        sceneFunc={drawGrid}
        stroke={gridColor}
        strokeWidth={1 / viewport.scale}
        listening={false}
        perfectDrawEnabled={false}
      />
    </Layer>
  );
}
