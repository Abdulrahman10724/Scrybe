import { Circle, Group, Path } from "react-konva";

// Small padlock on a locked node; readable on paper and on the mat.
export default function LockBadge({ x, y }) {
  return (
    <Group x={x} y={y} listening={false}>
      <Circle radius={11} fill="#FDFDFB" stroke="#14211E" strokeWidth={1.5} perfectDrawEnabled={false} />
      <Path x={-4.5} y={-5.5} data="M1.8 5V3.2a2.7 2.7 0 0 1 5.4 0V5" stroke="#14211E" strokeWidth={1.6} />
      <Path x={-4.5} y={-5.5} data="M0 5h9v6H0z" fill="#14211E" />
    </Group>
  );
}
