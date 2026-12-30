import { Arrow, Circle, Line, Rect, Text } from "react-konva";
import useInkColor from "../../../hooks/canvas/useInkColor";

// Previews while drawing: the local creation draft, arrow drafts and the
// draft another user is drawing (all non-interactive).
export default function DraftShapes({
  activeTool,
  viewport,
  creationDraft,
  arrowDraft,
  arrowShapeRef,
  remoteDraft,
  buildPresetData,
  draftRectRef,
  draftPolygonRef,
  draftTextRectRef,
  draftTextLabelRef,
  draftCircleRef,
  draftLineRef,
}) {
  const ink = useInkColor();
  return (
    <>
      {creationDraft &&
        activeTool !== "arrow" &&
        (() => {
          const { tool, start } = creationDraft;
          const draftData = buildPresetData(tool, {
            width: 24,
            height: 24,
          });
          const draftFill = draftData.fill || draftData.color || "#E5E7EB";
          const draftStroke = ink(
            draftData.stroke || draftData.color || "#A1A1AA",
          );

          return (
            <>
              {tool === "sticky" && (
                <Rect
                  ref={draftRectRef}
                  x={start.x}
                  y={start.y}
                  width={24}
                  height={24}
                  fill={draftFill}
                  stroke={draftStroke}
                  strokeWidth={1.5 / viewport.scale}
                  dash={[6, 4]}
                  cornerRadius={10}
                  opacity={0.7}
                  listening={false}
                />
              )}
              {tool === "rectangle" && (
                <Rect
                  ref={draftRectRef}
                  x={start.x}
                  y={start.y}
                  width={24}
                  height={24}
                  fill={draftFill}
                  stroke={draftStroke}
                  strokeWidth={1.5 / viewport.scale}
                  dash={[6, 4]}
                  cornerRadius={8}
                  opacity={0.7}
                  listening={false}
                />
              )}
              {(tool === "diamond" || tool === "triangle") && (
                <Line
                  ref={draftPolygonRef}
                  x={start.x}
                  y={start.y}
                  points={
                    tool === "diamond"
                      ? [12, 0, 24, 12, 12, 24, 0, 12]
                      : [12, 0, 24, 24, 0, 24]
                  }
                  closed
                  fill={draftFill}
                  stroke={draftStroke}
                  strokeWidth={1.5 / viewport.scale}
                  dash={[6, 4]}
                  opacity={0.7}
                  listening={false}
                />
              )}
              {tool === "text" && (
                <>
                  <Rect
                    ref={draftTextRectRef}
                    x={start.x}
                    y={start.y}
                    width={180}
                    height={48}
                    fill="transparent"
                    stroke={draftStroke}
                    strokeWidth={1.5 / viewport.scale}
                    dash={[6, 4]}
                    cornerRadius={8}
                    opacity={0.7}
                    listening={false}
                  />
                  <Text
                    ref={draftTextLabelRef}
                    x={start.x + 12}
                    y={start.y + 10}
                    width={156}
                    height={28}
                    text="Text block"
                    fontSize={16}
                    fill={draftStroke}
                    opacity={0.7}
                    listening={false}
                  />
                </>
              )}
              {tool === "circle" && (
                <Circle
                  ref={draftCircleRef}
                  x={start.x}
                  y={start.y}
                  radius={12}
                  fill={draftFill}
                  stroke={draftStroke}
                  strokeWidth={1.5 / viewport.scale}
                  opacity={0.7}
                  listening={false}
                />
              )}
              {tool === "line" && (
                <Line
                  ref={draftLineRef}
                  x={start.x}
                  y={start.y}
                  points={[0, 0, 0, 0]}
                  stroke={draftStroke}
                  strokeWidth={1.5 / viewport.scale}
                  dash={[6, 4]}
                  lineCap="round"
                  lineJoin="round"
                  opacity={0.7}
                  listening={false}
                />
              )}
            </>
          );
        })()}

      {arrowDraft && activeTool === "arrow" && (
        <Arrow
          ref={arrowShapeRef}
          x={arrowDraft.start.x}
          y={arrowDraft.start.y}
          points={[0, 0, 0, 0]}
          stroke="#6366F1"
          fill="#6366F1"
          strokeWidth={2 / viewport.scale}
          dash={[6, 4]}
          pointerLength={10}
          pointerWidth={8}
          listening={false}
        />
      )}
      {remoteDraft && remoteDraft.type === "arrow" && (
        <Arrow
          x={remoteDraft.start.x}
          y={remoteDraft.start.y}
          points={[
            0,
            0,
            remoteDraft.end.x - remoteDraft.start.x,
            remoteDraft.end.y - remoteDraft.start.y,
          ]}
          stroke="#F97316"
          fill="#F97316"
          strokeWidth={2 / viewport.scale}
          dash={[6, 4]}
          pointerLength={10}
          pointerWidth={8}
          opacity={0.7}
          listening={false}
        />
      )}

      {remoteDraft &&
        remoteDraft.tool &&
        (() => {
          const current = remoteDraft.current || remoteDraft.start;
          const left = Math.min(remoteDraft.start.x, current.x);
          const top = Math.min(remoteDraft.start.y, current.y);
          const width = Math.max(
            24,
            Math.abs(current.x - remoteDraft.start.x),
          );
          const height = Math.max(
            24,
            Math.abs(current.y - remoteDraft.start.y),
          );
          const draftData = buildPresetData(remoteDraft.tool, {
            width,
            height,
          });
          const draftFill = draftData.fill || draftData.color || "#FED7AA";
          const draftStroke = "#F97316";
          const lineDx = current.x - remoteDraft.start.x;
          const lineDy = current.y - remoteDraft.start.y;

          return (
            <>
              {remoteDraft.tool === "sticky" && (
                <Rect
                  x={left}
                  y={top}
                  width={width}
                  height={height}
                  fill={draftFill}
                  stroke={draftStroke}
                  strokeWidth={1.5 / viewport.scale}
                  dash={[6, 4]}
                  cornerRadius={10}
                  opacity={0.6}
                  listening={false}
                />
              )}
              {remoteDraft.tool === "rectangle" && (
                <Rect
                  x={left}
                  y={top}
                  width={width}
                  height={height}
                  fill={draftFill}
                  stroke={draftStroke}
                  strokeWidth={1.5 / viewport.scale}
                  dash={[6, 4]}
                  cornerRadius={8}
                  opacity={0.6}
                  listening={false}
                />
              )}
              {(remoteDraft.tool === "diamond" ||
                remoteDraft.tool === "triangle") && (
                <Line
                  x={left}
                  y={top}
                  points={
                    remoteDraft.tool === "diamond"
                      ? [
                          width / 2,
                          0,
                          width,
                          height / 2,
                          width / 2,
                          height,
                          0,
                          height / 2,
                        ]
                      : [width / 2, 0, width, height, 0, height]
                  }
                  closed
                  fill={draftFill}
                  stroke={draftStroke}
                  strokeWidth={1.5 / viewport.scale}
                  dash={[6, 4]}
                  opacity={0.6}
                  listening={false}
                />
              )}
              {remoteDraft.tool === "text" && (
                <Rect
                  x={left}
                  y={top}
                  width={Math.max(width, 180)}
                  height={Math.max(height, 48)}
                  fill="transparent"
                  stroke={draftStroke}
                  strokeWidth={1.5 / viewport.scale}
                  dash={[6, 4]}
                  cornerRadius={8}
                  opacity={0.6}
                  listening={false}
                />
              )}
              {remoteDraft.tool === "circle" && (
                <Circle
                  x={left + width / 2}
                  y={top + height / 2}
                  radius={Math.max(width, height) / 2}
                  fill={draftFill}
                  stroke={draftStroke}
                  strokeWidth={1.5 / viewport.scale}
                  opacity={0.6}
                  listening={false}
                />
              )}
              {remoteDraft.tool === "line" && (
                <Line
                  x={remoteDraft.start.x}
                  y={remoteDraft.start.y}
                  points={[0, 0, lineDx, lineDy]}
                  stroke={draftStroke}
                  strokeWidth={1.5 / viewport.scale}
                  dash={[6, 4]}
                  lineCap="round"
                  lineJoin="round"
                  opacity={0.6}
                  listening={false}
                />
              )}
            </>
          );
        })()}
    </>
  );
}
