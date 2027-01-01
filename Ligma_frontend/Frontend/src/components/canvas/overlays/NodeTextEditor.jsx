import { inkOnMat, isTransparentFill } from "../../../lib/canvas/ink";
import { fitNoteFontSize, NOTE_LINE_HEIGHT, NOTE_PADDING } from "../../../lib/canvas/note-paper";

const DARK_INK = "#14211E";
const CLIP_PATHS = {
  diamond: "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)",
  triangle: "polygon(50% 0%, 100% 100%, 0% 100%)",
};

// Text style of each node type, the same as the node itself draws it.
function getTextStyle(node, value, bounds) {
  const data = node.data || {};
  if (node.type === "sticky") {
    return {
      color: data.textColor || DARK_INK,
      fontSize: fitNoteFontSize(value, bounds.width, bounds.height),
      lineHeight: NOTE_LINE_HEIGHT,
      padding: NOTE_PADDING,
    };
  }
  if (node.type === "text") {
    return { color: inkOnMat(data.color || "#18181B"), fontSize: data.fontSize || 16, lineHeight: 1, padding: 8 };
  }
  return {
    color: isTransparentFill(data.fill) ? inkOnMat("#18181B") : "#18181B",
    fontSize: 16,
    lineHeight: 1,
    padding: 12,
    isCentred: true,
  };
}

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
  const node = nodesMap[editingNodeId];
  if (!node || !selectedNodeBounds) return null;

  const { scale } = viewport;
  const style = getTextStyle(node, editingValue, selectedNodeBounds);
  const isLine = node.type === "line";

  const sendLiveText = (value) => emit("canvas:text", { workspaceId, nodeId: editingNodeId, value });

  const handleChange = (event) => {
    const { value } = event.target;
    setEditingValue(value);

    // Teammates see the typing at most every 120ms, latest value last.
    if (textEmitTimerRef.current) {
      pendingTextValueRef.current = value;
      return;
    }
    sendLiveText(value);
    textEmitTimerRef.current = setTimeout(() => {
      textEmitTimerRef.current = null;
      if (pendingTextValueRef.current === null) return;
      sendLiveText(pendingTextValueRef.current);
      pendingTextValueRef.current = null;
    }, 120);
  };

  return (
    <div
      className="pointer-events-none absolute z-30 flex"
      style={{
        left: selectedNodeBounds.x * scale + viewport.x,
        top: selectedNodeBounds.y * scale + viewport.y,
        width: Math.max(selectedNodeBounds.width * scale, isLine ? 160 : 0),
        height: Math.max(selectedNodeBounds.height * scale, isLine ? 72 : 0),
        alignItems: style.isCentred ? "center" : "stretch",
        clipPath: CLIP_PATHS[node.type],
      }}
    >
      <textarea
        autoFocus
        aria-label="Note text"
        placeholder="Write here"
        value={editingValue}
        onChange={handleChange}
        onFocus={({ target }) => target.setSelectionRange(target.value.length, target.value.length)}
        onBlur={handleEditorSave}
        onKeyDown={handleEditorKeyDown}
        className="pointer-events-auto m-0 block w-full resize-none overflow-auto border-0 bg-transparent font-medium outline-none placeholder:text-current placeholder:opacity-55 no-scrollbar"
        style={{
          fontFamily: "var(--font-hand)",
          fontWeight: node.type === "sticky" ? 500 : 400,
          fontSize: Math.max(isTouchDevice ? 16 : 8, style.fontSize * scale),
          lineHeight: style.lineHeight,
          color: style.color,
          caretColor: style.color,
          padding: style.padding * scale,
          textAlign: style.isCentred ? "center" : "left",
          // Centred text grows from the middle of its shape.
          fieldSizing: style.isCentred ? "content" : undefined,
          maxHeight: "100%",
        }}
      />
    </div>
  );
}
