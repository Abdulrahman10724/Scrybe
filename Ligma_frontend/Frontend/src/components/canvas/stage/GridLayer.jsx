import { Layer, Line } from "react-konva";

// Background grid (non-interactive).
export default function GridLayer({ viewport, gridLines, gridColor }) {
  return (
    <Layer listening={false}>
      {gridLines.map((line) => (
        <Line
          key={line.key}
          points={line.points}
          stroke={gridColor}
          strokeWidth={1 / viewport.scale}
          listening={false}
        />
      ))}
    </Layer>
  );
}
