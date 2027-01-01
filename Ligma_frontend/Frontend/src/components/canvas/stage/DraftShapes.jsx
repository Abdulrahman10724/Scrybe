import { Arrow, Circle, Line, Rect, Text } from "react-konva";
import NotePaper from "../nodes/NotePaper";
import useHandFont from "../../../hooks/canvas/useHandFont";
import { inkOnMat } from "../../../lib/canvas/ink";
import { getDraftAttrs, getDraftGeometry } from "../../../lib/canvas/draft-geometry";

const REMOTE_COLOR = "#FFB868";
const ZONE_COLOR = "#CBE8DC";

// One shape that is not saved yet, drawn with the colours it will have.
function DraftShape({ tool, start, current, data, scale, color, opacity, shapeRef, labelRef }) {
  const fontFamily = useHandFont();
  const geometry = getDraftGeometry(tool, start, current);
  const stroke = color || inkOnMat(data.stroke || data.color || "#ffffff");
  const shape = {
    ref: shapeRef,
    ...getDraftAttrs(tool, geometry),
    stroke,
    strokeWidth: Math.max(data.strokeWidth || 2, 1.5 / scale),
    opacity: opacity * (data.opacity ?? 1),
    listening: false,
    perfectDrawEnabled: false,
  };
  const dash = [7 / scale, 5 / scale];

  switch (tool) {
    case "sticky":
      return <NotePaper {...shape} fill={data.fill} lift={0.6} stroke={color} strokeWidth={color ? 2 / scale : 0} />;
    case "zone":
      return <Rect {...shape} stroke={color || ZONE_COLOR} fill="rgba(203,232,220,0.12)" strokeWidth={2 / scale} dash={dash} />;
    case "rectangle":
      return <Rect {...shape} fill={data.fill} cornerRadius={data.cornerRadius} />;
    case "circle":
      return <Circle {...shape} fill={data.fill} />;
    case "diamond":
    case "triangle":
      return <Line {...shape} closed fill={data.fill} lineJoin="round" />;
    case "line":
      return <Line {...shape} lineCap="round" />;
    case "arrow":
      return <Arrow {...shape} fill={stroke} pointerLength={10} pointerWidth={8} lineCap="round" />;
    case "text":
      return (
        <>
          <Rect {...shape} strokeWidth={1.5 / scale} dash={dash} />
          <Text
            ref={labelRef}
            x={geometry.x + 8}
            y={geometry.y + 8}
            text="Text"
            fontSize={data.fontSize || 16}
            fontFamily={fontFamily}
            fill={stroke}
            opacity={opacity}
            listening={false}
          />
        </>
      );
    default:
      return null;
  }
}

// Everything that is not a saved node yet: the shape under the cursor before
// the click, the one being drawn, and the one a teammate is drawing.
export default function DraftShapes({
  activeTool,
  viewport,
  ghostPoint,
  creationDraft,
  remoteDraft,
  buildPresetData,
  draftShapeRef,
  draftTextLabelRef,
}) {
  const { scale } = viewport;
  const remoteTool = remoteDraft?.tool || remoteDraft?.type;

  return (
    <>
      {ghostPoint && !creationDraft && activeTool !== "select" && (
        <DraftShape tool={activeTool} start={ghostPoint} data={buildPresetData(activeTool)} scale={scale} opacity={0.6} />
      )}

      {creationDraft && (
        <DraftShape
          tool={creationDraft.tool}
          start={creationDraft.start}
          current={creationDraft.current}
          data={buildPresetData(creationDraft.tool)}
          scale={scale}
          opacity={0.95}
          shapeRef={draftShapeRef}
          labelRef={draftTextLabelRef}
        />
      )}

      {remoteTool && (
        <DraftShape
          tool={remoteTool}
          start={remoteDraft.start}
          current={remoteDraft.current || remoteDraft.end}
          data={buildPresetData(remoteTool)}
          scale={scale}
          color={REMOTE_COLOR}
          opacity={0.65}
        />
      )}
    </>
  );
}
