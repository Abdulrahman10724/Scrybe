import { Group, Label, Layer, Path, Tag, Text } from "react-konva";
import { getPersonColor } from "../../../lib/person-color";

// Teammates' cursors, the same size at every zoom level.
export default function RemoteCursorsLayer({ remoteCursors, scale }) {
  return (
    <Layer listening={false}>
      {Object.values(remoteCursors).map((cursor) => {
        const color = getPersonColor(cursor.userId);
        return (
          <Group key={cursor.userId} x={cursor.x} y={cursor.y} scaleX={1 / scale} scaleY={1 / scale}>
            <Path data="M0 0L17 11L9 12.6L5 20Z" fill={color} stroke="#ffffff" strokeWidth={1.5} lineJoin="round" />
            <Label x={15} y={17}>
              <Tag fill={color} cornerRadius={2} />
              <Text text={cursor.name || "Guest"} fontSize={14} fontStyle="600" fontFamily='"Familjen Grotesk Variable", sans-serif' padding={4} fill="#14211E" />
            </Label>
          </Group>
        );
      })}
    </Layer>
  );
}
