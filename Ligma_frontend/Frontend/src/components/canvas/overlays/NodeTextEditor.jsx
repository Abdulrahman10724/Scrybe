import useInkColor, { isTransparentFill } from "../../../hooks/canvas/useInkColor";

// Textarea placed over the node whose text is being edited.
export default function NodeTextEditor({
  viewport,
  isTouchDevice,
  selectedNodeBounds,
  editingNodeId,
  workspaceId,
  nodesMap,
  editingValue,
  handleEditorSave,
  handleEditorKeyDown,
  setEditingValue,
  textEmitTimerRef,
  emit,
  pendingTextValueRef,
}) {
  const ink = useInkColor();

  return (
    <>
      {editingNodeId &&
        selectedNodeBounds &&
        (() => {
          const editingNode = nodesMap[editingNodeId];
          const textColor =
            editingNode?.type === "sticky"
              ? editingNode?.data?.textColor || "#18181B"
              : editingNode?.type === "text"
                ? ink(editingNode?.data?.color || "#18181B")
                : isTransparentFill(editingNode?.data?.fill)
                  ? ink("#18181B")
                  : "#18181B";
          const isCircleEdit = editingNode?.type === "circle";
          const isPolygonEdit =
            editingNode?.type === "diamond" || editingNode?.type === "triangle";
          const boxWidth = Math.max(
            selectedNodeBounds.width * viewport.scale,
            editingNode?.type === "line" ? 160 : 0,
          );
          const boxHeight = Math.max(
            selectedNodeBounds.height * viewport.scale,
            editingNode?.type === "line" ? 72 : 0,
          );
          const circleInset = isCircleEdit
            ? Math.max(14, Math.round(Math.min(boxWidth, boxHeight) * 0.12))
            : 0;
          const editingPadding =
            editingNode?.type === "sticky" || editingNode?.type === "rectangle"
              ? 12
              : isCircleEdit || isPolygonEdit
                ? 16
                : 12;

          return (
            <textarea
              autoFocus
              value={editingValue}
              onChange={(event) => {
                const value = event.target.value;
                setEditingValue(value);

                if (!textEmitTimerRef.current) {
                  emit("canvas:text", {
                    workspaceId,
                    nodeId: editingNodeId,
                    value,
                  });
                  textEmitTimerRef.current = setTimeout(() => {
                    textEmitTimerRef.current = null;
                    if (pendingTextValueRef.current !== null) {
                      const pending = pendingTextValueRef.current;
                      pendingTextValueRef.current = null;
                      emit("canvas:text", {
                        workspaceId,
                        nodeId: editingNodeId,
                        value: pending,
                      });
                    }
                  }, 120);
                } else {
                  pendingTextValueRef.current = value;
                }
              }}
              onBlur={handleEditorSave}
              onKeyDown={handleEditorKeyDown}
              className="absolute z-30 block resize-none bg-transparent outline-none border-0 m-0 p-0 shadow-2xl"
              style={{
                left: `${selectedNodeBounds.x * viewport.scale + viewport.x}px`,
                top: `${selectedNodeBounds.y * viewport.scale + viewport.y}px`,
                width: `${boxWidth}px`,
                height: `${Math.max(boxHeight, 64)}px`,
                color: textColor,
                fontFamily: "Inter, system-ui, sans-serif",
                fontSize: `${Math.max(
                  isTouchDevice ? 16 : 8,
                  (editingNode?.type === "text" ? editingNode?.data?.fontSize || 16 : 13) * viewport.scale
                )}px`,
                lineHeight: 1.4,
                textAlign:
                  editingNode?.type === "sticky" ||
                  editingNode?.type === "rectangle"
                    ? "left"
                    : "center",
                overflow: "hidden",
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
                boxSizing: "border-box",
                padding: editingPadding,
                borderRadius: isCircleEdit
                  ? "50%"
                  : isPolygonEdit
                    ? 0
                    : "0.75rem",
                clipPath:
                  editingNode?.type === "diamond"
                    ? "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)"
                    : editingNode?.type === "triangle"
                      ? "polygon(50% 0%, 100% 100%, 0% 100%)"
                      : undefined,
                background: "transparent",
                caretColor: textColor,
                opacity: editingNode?.locked ? 0.82 : 1,
              }}
              placeholder="Enter text"
            />
          );
        })()}
    </>
  );
}
