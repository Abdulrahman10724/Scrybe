import { useCallback } from "react";
import { DEFAULT_NODE_DATA } from "../../components/canvas/canvasConfig";
import { createCanvasNode } from "../../redux/canvasSlice";
import { getDraftGeometry } from "../../lib/canvas/draft-geometry";
import { toast } from "sonner";

// Tools whose text is typed right after they are placed.
const WRITING_TOOLS = new Set(["sticky", "text"]);

// The part of a draft's geometry each node type stores in its data.
function getSizeData(tool, geometry) {
  if (tool === "circle") return { radius: Math.round(geometry.radius) };
  if (tool === "line" || tool === "arrow") {
    return { dx: Math.round(geometry.dx), dy: Math.round(geometry.dy) };
  }
  return { width: Math.round(geometry.width), height: Math.round(geometry.height) };
}

export default function useCanvasDrawing(ctx) {
  const {
    toolNoteColor,
    toolFillColor,
    toolStrokeColor,
    toolStrokeWidth,
    toolEdges,
    toolOpacity,
    dispatch,
    workspaceId,
    openNewNodeEditor,
  } = ctx;

  // Data for a new node with the chosen colours, at its default size.
  const buildPresetData = useCallback(
    (tool) => {
      const defaults = DEFAULT_NODE_DATA[tool] || {};
      switch (tool) {
        case "sticky":
          return { ...defaults, fill: toolNoteColor };
        case "text":
          return { ...defaults, color: toolStrokeColor };
        case "arrow":
        case "line":
          return { ...defaults, color: toolStrokeColor, strokeWidth: toolStrokeWidth, opacity: toolOpacity };
        case "rectangle":
        case "circle":
        case "diamond":
        case "triangle":
          return {
            ...defaults,
            fill: toolFillColor === "transparent" ? "rgba(0,0,0,0)" : toolFillColor,
            stroke: toolStrokeColor,
            strokeWidth: toolStrokeWidth,
            opacity: toolOpacity,
            ...(tool === "rectangle" && { cornerRadius: toolEdges === "round" ? 8 : 0 }),
          };
        default:
          return defaults;
      }
    },
    [toolNoteColor, toolFillColor, toolStrokeColor, toolStrokeWidth, toolEdges, toolOpacity],
  );

  const commitCreationDraft = useCallback(
    async ({ tool, start, current }) => {
      const geometry = getDraftGeometry(tool, start, current);
      const payload = {
        type: tool,
        x: Math.round(geometry.x),
        y: Math.round(geometry.y),
        data: { ...buildPresetData(tool), ...getSizeData(tool, geometry) },
      };

      const result = await dispatch(createCanvasNode({ workspaceId, payload }));
      if (createCanvasNode.rejected.match(result)) {
        toast.error(result.payload || "Failed to create node");
        return;
      }
      const node = result.payload?.data?.node;
      if (node && WRITING_TOOLS.has(tool)) openNewNodeEditor(node);
    },
    [buildPresetData, dispatch, openNewNodeEditor, workspaceId],
  );

  return {
    buildPresetData,
    commitCreationDraft,
  };
}
