import { memo, useState } from "react";
import { ChevronDown, ChevronUp, MoreHorizontal, Palette, PencilLine, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import PresenceAvatarStack from "@/components/presence/PresenceAvatarStack";
import { ZONE_COLOR_PRESETS } from "@/lib/presence-zone.utils";

const HANDLES = [
  { key: "nw", className: "left-0 top-0 cursor-nwse-resize" },
  { key: "ne", className: "left-full top-0 cursor-nesw-resize" },
  { key: "sw", className: "left-0 top-full cursor-nesw-resize" },
  { key: "se", className: "left-full top-full cursor-nwse-resize" },
];

// The part of a zone you can touch: a tape label to select and move it, its
// menu, and corner handles. The area itself lets clicks through to the notes.
function PresenceZoneCard({
  zone,
  screenStyle,
  isSelected,
  activeUsers,
  canManage,
  onSelect,
  onDragStart,
  onResizeStart,
  onToggleCollapse,
  onEdit,
  onDelete,
  onColorChange,
}) {
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  return (
    <div className="absolute" style={screenStyle}>
      <div className="absolute -top-4 left-2.5 flex items-center gap-2">
        <div className="masking-tape pointer-events-auto flex h-8 -rotate-1 items-center pl-4 pr-2">
          <button
            type="button"
            title={zone.name}
            aria-pressed={isSelected}
            onClick={() => onSelect(zone.id)}
            onPointerDown={(event) => canManage && onDragStart(event, zone)}
            className={`max-w-52 truncate pr-2 text-base ${canManage ? "cursor-grab touch-none active:cursor-grabbing" : "cursor-pointer"} ${
              isSelected ? "underline decoration-2 underline-offset-4" : ""
            }`}
          >
            {zone.name}
          </button>

          {canManage && (
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={`Options for ${zone.name}`}
                className="grid h-7 w-7 cursor-pointer place-items-center rounded-[3px] hover:bg-black/10"
              >
                <MoreHorizontal className="h-4 w-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-48">
                <DropdownMenuItem onClick={() => onEdit(zone)}>
                  <PencilLine /> Rename and edit
                </DropdownMenuItem>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>
                    <Palette /> Change colour
                  </DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="grid grid-cols-4 gap-2 p-2">
                    {ZONE_COLOR_PRESETS.map((color) => (
                      <DropdownMenuItem
                        key={color}
                        aria-label={`Colour ${color}`}
                        className="h-8 w-8 rounded-[3px] border border-black/25"
                        style={{ backgroundColor: color }}
                        onClick={() => onColorChange(zone, color)}
                      />
                    ))}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuItem onClick={() => onToggleCollapse(zone)}>
                  {zone.collapsed ? <ChevronDown /> : <ChevronUp />}
                  {zone.collapsed ? "Show area" : "Show label only"}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onClick={() => setConfirmDeleteOpen(true)}>
                  <Trash2 /> Delete zone
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        {activeUsers.length > 0 && (
          <div className="pointer-events-auto">
            <PresenceAvatarStack users={activeUsers} size="sm" />
          </div>
        )}
      </div>

      {canManage && isSelected && !zone.collapsed &&
        HANDLES.map(({ key, className }) => (
          <button
            key={key}
            type="button"
            aria-label={`Resize ${zone.name}`}
            onPointerDown={(event) => onResizeStart(event, zone, key)}
            className={`pointer-events-auto absolute grid h-7 w-7 -translate-x-1/2 -translate-y-1/2 touch-none place-items-center ${className}`}
          >
            <span className="h-3 w-3 border-2 border-[#14211E] bg-white" />
          </button>
        ))}

      <Dialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete “{zone.name}”?</DialogTitle>
            <DialogDescription>
              Only the zone goes away. The notes inside it stay where they are.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDeleteOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setConfirmDeleteOpen(false);
                onDelete(zone);
              }}
            >
              Delete zone
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default memo(PresenceZoneCard);
