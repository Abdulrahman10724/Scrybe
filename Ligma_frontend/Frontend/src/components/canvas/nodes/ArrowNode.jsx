import React from "react";
import { Group, Arrow, Circle, Line, Text } from "react-konva";
import useInkColor from "../../../hooks/canvas/useInkColor";

const IS_COARSE =
  typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
const HANDLE_RADIUS = IS_COARSE ? 13 : 6;
const HIT_WIDTH = IS_COARSE ? 30 : 16;
// ArrowNode renders as a directed arrow from (x,y) to (x+dx, y+dy)
// data.dx and data.dy encode the vector; defaults to a 150px horizontal arrow
function ArrowNode({
  node,
  isSelected,
  canEdit = true,
  permissions,
  onDragEnd,
  onDragMove,
  onClick,
  onDoubleClick,
  onEndpointDragMove,
  onEndpointDragEnd,
  onMouseEnter,
  onMouseLeave,
}) {
  const ink = useInkColor();
  const { x, y, data = {} } = node;
  const dx = data.dx ?? 150;
  const dy = data.dy ?? 0;
  const stroke = ink(data.color || "#6366F1");
  const strokeWidth = data.strokeWidth || 2;
  const isLocked = Boolean(permissions?.isLocked);
  const isLine = node.type === "line";

  return (
    <Group
      id={`node-${node.id}`}
      x={x}
      y={y}
      draggable={permissions?.canMove ?? canEdit}
      onDragStart={(e) => {
        if (e.target.name() === "endpoint-handle") return;
        e.cancelBubble = true;
      }}
      onDragMove={(e) => {
        if (e.target.name() === "endpoint-handle") return; // handle manages its own drag
        e.cancelBubble = true;
        onDragMove(node.id, e.target.x(), e.target.y());
      }}
      onDragEnd={(e) => {
        if (e.target.name() === "endpoint-handle") return;
        e.cancelBubble = true;
        onDragEnd(node.id, e.target.x(), e.target.y());
      }}
      onClick={() => onClick(node.id)}
      onDblClick={() => permissions?.canEdit && onDoubleClick(node.id)}
      onTap={() => onClick(node.id)}
      onDblTap={() => permissions?.canEdit && onDoubleClick(node.id)}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {/* Wider invisible hit-area so thin arrows are easy to click/select */}
      {isLine ? (
        <>
          <Line
            points={[0, 0, dx, dy]}
            stroke="transparent"
            strokeWidth={HIT_WIDTH}
            hitStrokeWidth={HIT_WIDTH}
            listening
          />

          <Line
            points={[0, 0, dx, dy]}
            stroke={isSelected ? "#4F46E5" : stroke}
            strokeWidth={isSelected ? Math.max(3, strokeWidth) : strokeWidth}
            lineCap="round"
            lineJoin="round"
            listening={false}
            opacity={isLocked ? 0.82 : (data.opacity ?? 1)}
          />
        </>
      ) : (
        <>
          <Arrow
            points={[0, 0, dx, dy]}
            stroke="transparent"
            strokeWidth={HIT_WIDTH}
            hitStrokeWidth={HIT_WIDTH}
            listening
          />

          <Arrow
            points={[0, 0, dx, dy]}
            stroke={isSelected ? "#4F46E5" : stroke}
            strokeWidth={isSelected ? Math.max(3, strokeWidth) : strokeWidth}
            fill={isSelected ? "#4F46E5" : stroke}
            pointerLength={10}
            pointerWidth={8}
            listening={false}
            opacity={isLocked ? 0.82 : (data.opacity ?? 1)}
          />
        </>
      )}

      {data.label && (
        <Text
          x={dx / 2 - 40}
          y={dy / 2 - 18}
          width={80}
          text={data.label}
          fontSize={11}
          fontFamily="Inter, system-ui, sans-serif"
          fill="#71717A"
          align="center"
          listening={false}
        />
      )}

      {isLocked && (
        <Text
          x={dx / 2 - 28}
          y={dy / 2 - 28}
          width={56}
          text="Locked"
          fontSize={10}
          fontFamily="Inter, system-ui, sans-serif"
          fill="#991B1B"
          align="center"
          listening={false}
        />
      )}

      {/* Endpoint handles — only when selected + editable, replaces box-Transformer */}
      {isSelected && canEdit && (
        <>
          <Circle
            name="endpoint-handle"
            x={0}
            y={0}
            radius={HANDLE_RADIUS}
            fill="#FFFFFF"
            stroke="#4F46E5"
            strokeWidth={2}
            draggable
            onDragStart={(e) => {
              e.cancelBubble = true;
            }}
            onDragMove={(e) => {
              e.cancelBubble = true;
              onEndpointDragMove?.(
                node.id,
                "start",
                e.target.x(),
                e.target.y(),
              );
            }}
            onDragEnd={(e) => {
              e.cancelBubble = true;
              onEndpointDragEnd?.(node.id, "start", e.target.x(), e.target.y());
            }}
          />
          <Circle
            name="endpoint-handle"
            x={dx}
            y={dy}
            radius={6}
            fill="#FFFFFF"
            stroke="#4F46E5"
            strokeWidth={2}
            draggable
            onDragStart={(e) => {
              e.cancelBubble = true;
            }}
            onDragMove={(e) => {
              e.cancelBubble = true;
              onEndpointDragMove?.(node.id, "end", e.target.x(), e.target.y());
            }}
            onDragEnd={(e) => {
              e.cancelBubble = true;
              onEndpointDragEnd?.(node.id, "end", e.target.x(), e.target.y());
            }}
          />
        </>
      )}
    </Group>
  );
}
function areEqual(prevProps, nextProps) {
  return (
    prevProps.node === nextProps.node &&
    prevProps.isSelected === nextProps.isSelected &&
    prevProps.canEdit === nextProps.canEdit &&
    prevProps.permissions?.canMove === nextProps.permissions?.canMove &&
    prevProps.permissions?.canEdit === nextProps.permissions?.canEdit &&
    prevProps.permissions?.canResize === nextProps.permissions?.canResize &&
    prevProps.permissions?.isLocked === nextProps.permissions?.isLocked
  );
}

export default React.memo(ArrowNode, areEqual);
