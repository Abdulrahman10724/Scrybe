import { useCallback } from "react";
import { DEFAULT_NODE_DATA } from "../../components/canvas/canvasConfig";
import { createCanvasNode } from "../../redux/canvasSlice";
import { toast } from "sonner";

export default function useCanvasDrawing(ctx) {
  const {
    toolFillColor,
    toolStrokeColor,
    toolStrokeWidth,
    toolEdges,
    toolOpacity,
    dispatch,
    workspaceId,
  } = ctx;

  const buildPresetData = useCallback(
    (tool, size = {}) => {
      const width = size.width && size.width >= 24 ? size.width : 0;
      const height = size.height && size.height >= 24 ? size.height : 0;

      if (tool === "sticky") {
        return {
          ...DEFAULT_NODE_DATA.sticky,
          fill:
            toolFillColor === "transparent"
              ? DEFAULT_NODE_DATA.sticky.fill
              : toolFillColor,
          textColor: DEFAULT_NODE_DATA.sticky.textColor,
          width: width || DEFAULT_NODE_DATA.sticky.width,
          height: height || DEFAULT_NODE_DATA.sticky.height,
        };
      }

      if (tool === "text") {
        return {
          ...DEFAULT_NODE_DATA.text,
          color: toolStrokeColor,
          width: width || DEFAULT_NODE_DATA.text.width,
          height: height || DEFAULT_NODE_DATA.text.height,
        };
      }

      if (tool === "rectangle") {
        return {
          ...DEFAULT_NODE_DATA.rectangle,
          fill:
            toolFillColor === "transparent" ? "rgba(0,0,0,0)" : toolFillColor,
          stroke: toolStrokeColor,
          strokeWidth: toolStrokeWidth,
          cornerRadius: toolEdges === "round" ? 8 : 0,
          opacity: toolOpacity,
          width: width || DEFAULT_NODE_DATA.rectangle.width,
          height: height || DEFAULT_NODE_DATA.rectangle.height,
        };
      }

      if (tool === "diamond" || tool === "triangle") {
        const sizeValue =
          Math.max(width, height) || DEFAULT_NODE_DATA[tool].width;
        return {
          ...DEFAULT_NODE_DATA[tool],
          fill:
            toolFillColor === "transparent" ? "rgba(0,0,0,0)" : toolFillColor,
          stroke: toolStrokeColor,
          strokeWidth: toolStrokeWidth,
          opacity: toolOpacity,
          width: sizeValue,
          height: sizeValue,
        };
      }

      if (tool === "circle") {
        const radius = Math.max(
          24,
          Math.round(Math.max(width, height) / 2) ||
            DEFAULT_NODE_DATA.circle.radius,
        );
        return {
          ...DEFAULT_NODE_DATA.circle,
          fill:
            toolFillColor === "transparent" ? "rgba(0,0,0,0)" : toolFillColor,
          stroke: toolStrokeColor,
          strokeWidth: toolStrokeWidth,
          opacity: toolOpacity,
          radius,
        };
      }

      if (tool === "arrow") {
        return {
          ...DEFAULT_NODE_DATA.arrow,
          color: toolStrokeColor,
          strokeWidth: toolStrokeWidth,
          opacity: toolOpacity,
          dx: size.dx ?? DEFAULT_NODE_DATA.arrow.dx,
          dy: size.dy ?? DEFAULT_NODE_DATA.arrow.dy,
        };
      }

      if (tool === "line") {
        return {
          ...DEFAULT_NODE_DATA.line,
          color: toolStrokeColor,
          strokeWidth: toolStrokeWidth,
          opacity: toolOpacity,
          dx: size.dx ?? DEFAULT_NODE_DATA.line.dx,
          dy: size.dy ?? DEFAULT_NODE_DATA.line.dy,
        };
      }

      return DEFAULT_NODE_DATA[tool] || {};
    },
    [toolFillColor, toolStrokeColor, toolStrokeWidth, toolEdges, toolOpacity],
  );

  const commitCreationDraft = useCallback(
    async (draft) => {
      if (!draft) return;

      const point = draft.current || draft.start;
      const width = Math.abs(point.x - draft.start.x);
      const height = Math.abs(point.y - draft.start.y);
      const x = Math.min(draft.start.x, point.x);
      const y = Math.min(draft.start.y, point.y);

        if (draft.tool === "line") {
        const ldx = Math.round(point.x - draft.start.x);
        const ldy = Math.round(point.y - draft.start.y);
        const tooShort = Math.abs(ldx) + Math.abs(ldy) < 6;
        const payload = {
          type: "line",
          x: Math.round(draft.start.x),
          y: Math.round(draft.start.y),
          data: buildPresetData("line", tooShort ? {} : { dx: ldx, dy: ldy }),
        };

        const result = await dispatch(
          createCanvasNode({ workspaceId, payload }),
        );
        if (createCanvasNode.rejected.match(result)) {
          toast.error(result.payload || "Failed to create node");
        }
        return;
      }

      const size =
        draft.tool === "circle" ||
        draft.tool === "diamond" ||
        draft.tool === "triangle"
          ? { width: Math.max(width, height), height: Math.max(width, height) }
          : { width, height };

      const payload = {
        type: draft.tool,
        x: Math.round(x),
        y: Math.round(y),
        data: buildPresetData(draft.tool, size),
      };

      const result = await dispatch(createCanvasNode({ workspaceId, payload }));
      if (createCanvasNode.rejected.match(result)) {
        toast.error(result.payload || "Failed to create node");
      }
    },
    [buildPresetData, dispatch, workspaceId],
  );

  return {
    buildPresetData,
    commitCreationDraft,
  };
}
