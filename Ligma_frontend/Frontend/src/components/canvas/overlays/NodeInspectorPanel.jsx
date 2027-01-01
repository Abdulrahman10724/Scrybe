import { ChevronDown, ChevronUp, PencilLine, Trash2, X } from "lucide-react";
import { Button } from "../../ui/button";
import ColorSwatchPicker from "../ColorSwatchPicker";
import { INK_COLORS, PAPER_COLORS, PEN_COLORS } from "../canvasColors";
import { getPaperFill } from "../../../lib/canvas/note-paper";

const TYPE_NAMES = { sticky: "Note" };
const LINE_TYPES = new Set(["arrow", "line"]);

// The colour pickers of each node type: which data field each one changes.
const COLOR_PICKERS = {
  sticky: [
    { field: "fill", label: "Paper", colors: PAPER_COLORS, read: getPaperFill },
    { field: "textColor", label: "Pen colour", colors: PEN_COLORS, read: (color) => color || PEN_COLORS[0] },
  ],
  text: [{ field: "color", label: "Text colour", colors: INK_COLORS, isInk: true }],
  arrow: [{ field: "color", label: "Arrow colour", colors: INK_COLORS, isInk: true }],
  line: [{ field: "color", label: "Line colour", colors: INK_COLORS, isInk: true }],
};
const SHAPE_PICKERS = [
  { field: "fill", label: "Fill", colors: PAPER_COLORS, allowTransparent: true, read: (color) => color || "transparent" },
  { field: "stroke", label: "Line colour", colors: INK_COLORS, isInk: true },
];

// What can be done with the selected node: its text, colours, and delete.
export default function NodeInspectorPanel({
  selectedNode,
  selectedCount,
  editingNodeId,
  inspectorMin,
  canDelete,
  selectedNodePermissions,
  setInspectorMin,
  setSelectedNodeIds,
  handleNodeDoubleClick,
  handleInspectorChange,
  onDelete,
}) {
  if (!selectedNode || editingNodeId) return null;

  const { type, data = {} } = selectedNode;
  const name = TYPE_NAMES[type] || type;
  const pickers = COLOR_PICKERS[type] || SHAPE_PICKERS;
  const canEdit = selectedCount === 1 && selectedNodePermissions.canEdit;

  return (
    <aside
      aria-label="Selected item"
      className="paper-sheet sheet-in absolute bottom-[76px] left-2 z-20 max-h-[45%] w-[18.5rem] overflow-y-auto p-4 lg:bottom-auto lg:left-auto lg:right-4 lg:top-4 lg:max-h-[calc(100%-7rem)]"
    >
      <div className="flex items-center gap-1">
        <h2 className="flex-1 text-base font-semibold first-letter:uppercase">
          {selectedCount > 1 ? `${selectedCount} items` : name}
        </h2>
        {canEdit && (
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            aria-label={inspectorMin ? "Show options" : "Hide options"}
            onClick={() => setInspectorMin((isMin) => !isMin)}
          >
            {inspectorMin ? <ChevronUp /> : <ChevronDown />}
          </Button>
        )}
        {canDelete && (
          <Button variant="ghost" size="icon" className="text-[color:var(--danger)]" aria-label="Delete" title="Delete" onClick={onDelete}>
            <Trash2 />
          </Button>
        )}
        <Button variant="ghost" size="icon" aria-label="Deselect" title="Deselect" onClick={() => setSelectedNodeIds([])}>
          <X />
        </Button>
      </div>

      {canEdit && (
        <div className={`mt-3 space-y-5 ${inspectorMin ? "hidden lg:block" : ""}`}>
          {!LINE_TYPES.has(type) && (
            <Button variant="outline" className="w-full" onClick={() => handleNodeDoubleClick(selectedNode.id)}>
              <PencilLine /> Edit text
            </Button>
          )}
          {pickers.map(({ field, label, colors, isInk, allowTransparent, read = (color) => color || INK_COLORS[0] }) => (
            <ColorSwatchPicker
              key={`${selectedNode.id}-${field}`}
              label={label}
              value={read(data[field])}
              onChange={(color) => handleInspectorChange(field, color === "transparent" ? "rgba(0,0,0,0)" : color)}
              colors={colors}
              isInk={isInk}
              allowTransparent={allowTransparent}
            />
          ))}
        </div>
      )}
      {selectedCount === 1 && !selectedNodePermissions.canEdit && (
        <p className="mt-2 text-sm text-[color:var(--foreground-secondary)]">
          {selectedNode.locked ? "This is locked, so it can't be changed." : "You can't change this one."}
        </p>
      )}
    </aside>
  );
}
