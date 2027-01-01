import { Transformer } from "react-konva";
import { MIN_DIMENSIONS } from "../canvasConfig";
import { SELECTION_COLOR } from "../../../lib/canvas/mat";

// Resize handles for the selected node. Rendered inside the nodes layer, as before.
export default function SelectionLayer({
  transformerRef,
  isTouchDevice,
  selectedNode,
  isShiftPressed,
}) {
  return (
             <Transformer
      ref={transformerRef}
      rotateEnabled={false}
      anchorSize={isTouchDevice ? 22 : 10}
      anchorCornerRadius={isTouchDevice ? 11 : 2}
      anchorStroke="#14211E"
      anchorFill="#FFFFFF"
      borderStroke={SELECTION_COLOR}
      anchorStrokeWidth={2}
      borderStrokeWidth={isTouchDevice ? 2 : 1}
      padding={isTouchDevice ? 6 : 0}
      keepRatio={
        selectedNode?.type === "circle" ||
        selectedNode?.type === "diamond" ||
        selectedNode?.type === "triangle" ||
        isShiftPressed
      }
      enabledAnchors={
        selectedNode?.type === "circle" ||
        selectedNode?.type === "diamond" ||
        selectedNode?.type === "triangle" ||
        isShiftPressed
          ? ["top-left", "top-right", "bottom-left", "bottom-right"]
          : [
              "top-left",
              "top-center",
              "top-right",
              "middle-right",
              "bottom-right",
              "bottom-center",
              "bottom-left",
              "middle-left",
            ]
      }
      boundBoxFunc={(oldBox, newBox) => {
        const min = MIN_DIMENSIONS[selectedNode?.type] || {
          width: 40,
          height: 32,
        };
        if (newBox.width < min.width || newBox.height < min.height) {
          return oldBox;
        }
        if (selectedNode?.type === "sticky" && min.maxAspect) {
          const ratio = newBox.width / newBox.height;
          if (ratio > min.maxAspect || ratio < 1 / min.maxAspect) {
            return oldBox;
          }
        }
        return newBox;
      }}
    />
  );
}
