import ColorSwatchPicker from "../ColorSwatchPicker";
import { STROKE_COLORS, BACKGROUND_COLORS } from "../ToolStylePanel";

// Colour/text controls for the selected node.
export default function NodeInspectorPanel({
  selectedNode,
  selectedNodeBounds,
  editingNodeId,
  inspectorMin,
  selectedNodePermissions,
  inspectorColors,
  setInspectorMin,
  setSelectedNodeIds,
  handleNodeDoubleClick,
  handleInspectorChange,
}) {
  return (
    <>
            {selectedNode && selectedNodeBounds && !editingNodeId && (
        <div
          className="absolute z-20 rounded-2xl border border-[color:var(--border)] bg-[color:var(--bg-surface)] p-3 shadow-2xl
            left-2 right-2 bottom-3 max-h-[38vh] overflow-y-auto
            md:left-auto md:right-4 md:top-20 md:bottom-auto md:w-72 md:max-h-none"
        >
          {/* Header */}
          <div className="mb-3 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-[color:var(--text-primary)]">
                Node inspector
              </p>
              <p className="text-xs text-[color:var(--text-secondary)] capitalize">
                {selectedNode.type}
              </p>
            </div>

            <div className="flex items-center">
              <button
                type="button"
                onClick={() => setInspectorMin((v) => !v)}
                className="md:hidden mr-3 text-xs font-medium text-[color:var(--text-secondary)]"
              >
                {inspectorMin ? "Expand" : "Minimize"}
              </button>

              <button
                onClick={() => setSelectedNodeIds([])}
                className="text-xs font-medium text-[color:var(--text-secondary)] hover:text-[color:var(--text-primary)]"
              >
                Clear
              </button>
            </div>
          </div>

          {/* Collapsible body (mobile par minimize hota hai, desktop par hamesha dikhta hai) */}
          <div className={inspectorMin ? "hidden md:block" : "block"}>
            <div className="mb-3 text-xs text-[color:var(--text-secondary)]">
              Double-click the node to edit its text. Resize with the corner
              handles.
            </div>

            {selectedNodePermissions.canEdit &&
              !["arrow", "line"].includes(selectedNode.type) && (
                <button
                  type="button"
                  onClick={() => handleNodeDoubleClick(selectedNode.id)}
                  className="mb-3 w-full rounded-lg bg-[color:var(--primary)] px-3 py-2 text-xs font-semibold text-[color:var(--primary-foreground)]"
                >
                  Edit text
                </button>
              )}

            {inspectorColors.length > 0 && (
              <div className="space-y-4">
                {inspectorColors.includes("fill") && (
                  <ColorSwatchPicker
                    label="Background"
                    value={
                      selectedNode.data?.fill &&
                      selectedNode.data.fill !== "rgba(0,0,0,0)"
                        ? selectedNode.data.fill
                        : "transparent"
                    }
                    onChange={(color) =>
                      handleInspectorChange(
                        "fill",
                        color === "transparent" ? "rgba(0,0,0,0)" : color,
                      )
                    }
                    colors={BACKGROUND_COLORS}
                    allowTransparent
                  />
                )}

                {inspectorColors.includes("stroke") && (
                  <ColorSwatchPicker
                    label="Border"
                    value={selectedNode.data?.stroke || "#000000"}
                    onChange={(color) => handleInspectorChange("stroke", color)}
                    colors={STROKE_COLORS}
                  />
                )}

                {inspectorColors.includes("color") &&
                  selectedNode.type === "text" && (
                    <ColorSwatchPicker
                      label="Text color"
                      value={selectedNode.data?.color || "#18181B"}
                      onChange={(color) => handleInspectorChange("color", color)}
                      colors={STROKE_COLORS}
                    />
                  )}

                {inspectorColors.includes("textColor") &&
                  selectedNode.type === "sticky" && (
                    <ColorSwatchPicker
                      label="Text color"
                      value={selectedNode.data?.textColor || "#18181B"}
                      onChange={(color) =>
                        handleInspectorChange("textColor", color)
                      }
                      colors={STROKE_COLORS}
                    />
                  )}

                {["arrow", "line"].includes(selectedNode.type) && (
                  <ColorSwatchPicker
                    label={selectedNode.type === "arrow" ? "Arrow color" : "Line color"}
                    value={selectedNode.data?.color || "#6366F1"}
                    onChange={(color) => handleInspectorChange("color", color)}
                    colors={STROKE_COLORS}
                  />
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
