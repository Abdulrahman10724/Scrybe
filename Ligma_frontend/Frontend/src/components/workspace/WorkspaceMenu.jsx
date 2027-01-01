import { EyeOff, MoreHorizontal, Trash2 } from "lucide-react";

import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from "@/components/ui/context-menu";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

const ITEM_CLASS = "min-h-10 cursor-pointer gap-2.5 px-2.5 text-[15px]";

// Hide and delete for one workspace: a right click anywhere on it, or the
// "…" button, which also works on a phone.
export function WorkspaceMenu({ workspace, canDelete, onHide, onDelete, buttonClassName, children }) {
  const items = [
    { label: "Hide workspace", Icon: EyeOff, onClick: () => onHide(workspace) },
    canDelete && { label: "Delete workspace", Icon: Trash2, onClick: () => onDelete(workspace), variant: "destructive" },
  ].filter(Boolean);

  const renderItems = (Item) =>
    items.map(({ label, Icon, onClick, variant }) => (
      <Item key={label} variant={variant} onClick={onClick} className={ITEM_CLASS}>
        <Icon aria-hidden="true" /> {label}
      </Item>
    ));

  return (
    <ContextMenu>
      <ContextMenuTrigger className="relative h-full">
        {children}
        <DropdownMenu>
          <DropdownMenuTrigger aria-label={`More for ${workspace.title}`} className={buttonClassName}>
            <MoreHorizontal aria-hidden="true" className="h-5 w-5" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">{renderItems(DropdownMenuItem)}</DropdownMenuContent>
        </DropdownMenu>
      </ContextMenuTrigger>
      <ContextMenuContent className="w-56">{renderItems(ContextMenuItem)}</ContextMenuContent>
    </ContextMenu>
  );
}
