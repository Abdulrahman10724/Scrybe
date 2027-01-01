import React from "react";
import {
  Circle,
  Diamond,
  Lock,
  MousePointer2,
  MoveUpRight,
  Slash,
  Square,
  SquareDashed,
  StickyNote,
  Triangle,
  Type,
  Unlock,
  UserLock,
} from "lucide-react";

const TOOL_GROUPS = [
  [
    { id: "select", label: "Select", icon: MousePointer2 },
    { id: "sticky", label: "Note", icon: StickyNote },
    { id: "text", label: "Text", icon: Type },
  ],
  [
    { id: "rectangle", label: "Rectangle", icon: Square },
    { id: "circle", label: "Circle", icon: Circle },
    { id: "diamond", label: "Diamond", icon: Diamond },
    { id: "triangle", label: "Triangle", icon: Triangle },
  ],
  [
    { id: "arrow", label: "Arrow", icon: MoveUpRight },
    { id: "line", label: "Line", icon: Slash },
  ],
  [{ id: "zone", label: "Zone", icon: SquareDashed }],
];

const ACTION_CLASS =
  "flex h-11 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-[5px] px-3 text-sm transition-colors hover:bg-white/10";

const Divider = () => <span aria-hidden="true" className="mx-1 h-6 w-px shrink-0 bg-white/20 max-sm:hidden" />;

function CanvasToolbar({ activeTool, onToolChange, canEdit, selectedNode, isLead, onToggleLock, onOpenPermissions }) {
  const isLocked = Boolean(selectedNode?.locked);

  if (!canEdit) {
    return (
      <p className="tool-tray absolute bottom-3 left-1/2 z-20 -translate-x-1/2 px-4 py-2 text-sm lg:bottom-5">
        You can view this desk
      </p>
    );
  }

  return (
    <div
      role="toolbar"
      aria-label="Drawing tools"
      className="tool-tray no-scrollbar absolute bottom-3 left-1/2 z-20 flex max-w-[calc(100%-1rem)] -translate-x-1/2 items-center p-1 max-lg:overflow-x-auto lg:bottom-5"
    >
      {TOOL_GROUPS.map((group, index) => (
        <React.Fragment key={group[0].id}>
          {index > 0 && <Divider />}
          {group.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className="tool-button"
              aria-label={label}
              aria-pressed={activeTool === id}
              onClick={() => onToolChange(id)}
            >
              <Icon className="h-5 w-5" strokeWidth={1.8} />
              <span className="tool-name" aria-hidden="true">{label}</span>
            </button>
          ))}
        </React.Fragment>
      ))}

      {selectedNode && isLead && (
        <>
          <Divider />
          <button type="button" className={ACTION_CLASS} onClick={onToggleLock}>
            {isLocked ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
            {isLocked ? "Unlock" : "Lock"}
          </button>
          <button type="button" className={ACTION_CLASS} onClick={onOpenPermissions}>
            <UserLock className="h-4 w-4" />
            Who can edit
          </button>
        </>
      )}
    </div>
  );
}

export default React.memo(CanvasToolbar);
