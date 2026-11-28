import { Group, Layer, Text, Path } from "react-konva";

// Other users' cursors.
export default function RemoteCursorsLayer({ remoteCursors }) {
  return (
    <Layer listening={false}>
      {Object.values(remoteCursors).map((cursor) => (
        <Group key={`cursor-group-${cursor.userId}`} listening={false}>
          <Path
            x={cursor.x}
            y={cursor.y}
            data="M0 0 L0 16 L4 12.5 L6.5 18 L8.5 17 L6 11.5 L11 11.5 Z"
            fill="#2563EB"
            stroke="#ffffff"
            strokeWidth={1}
            opacity={0.9}
          />
          <Text
            x={cursor.x + 12}
            y={cursor.y - 10}
            text={cursor.name || "Guest"}
            fontSize={12}
            fill="#ffffff"
            fontStyle="bold"
            listening={false}
          />
        </Group>
      ))}
    </Layer>
  );
}
