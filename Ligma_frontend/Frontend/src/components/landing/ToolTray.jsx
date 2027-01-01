import { Circle, MousePointer2, MoveUpRight, RotateCcw, Square, StickyNote } from "lucide-react";

// The same tools as on the real canvas, only fewer of them.
const TOOLS = [
  { id: "select", label: "Move", Icon: MousePointer2 },
  { id: "note", label: "Note", Icon: StickyNote },
  { id: "rectangle", label: "Rectangle", Icon: Square },
  { id: "circle", label: "Circle", Icon: Circle },
  { id: "arrow", label: "Arrow", Icon: MoveUpRight },
];

export function ToolTray({ tool, onPick, onReset }) {
  return (
    <div className="tool-tray flex gap-0.5 p-1" role="toolbar" aria-label="Try the tools">
      {TOOLS.map(({ id, label, Icon }) => (
        <button key={id} type="button" className="tool-button" aria-label={label} aria-pressed={tool === id} onClick={(event) => onPick(id, event)}>
          <Icon size={19} strokeWidth={1.9} />
          <span className="tool-name" aria-hidden="true">{label}</span>
        </button>
      ))}
      <span aria-hidden="true" className="mx-1 my-auto h-6 w-px bg-white/20" />
      <button type="button" className="tool-button" aria-label="Start over" onClick={onReset}>
        <RotateCcw size={18} strokeWidth={1.9} />
        <span className="tool-name" aria-hidden="true">Start over</span>
      </button>
    </div>
  );
}
