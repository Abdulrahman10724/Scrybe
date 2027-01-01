import { Copy, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Copied");
  } catch {
    toast.error("The browser didn't allow copying");
  }
}

// Buttons beside a message with a mouse, one menu button on a touch screen.
export function MessageActions({ text, canManage, onEdit, onDelete }) {
  const actions = [
    canManage && { label: "Edit", icon: Pencil, run: onEdit },
    { label: "Copy", icon: Copy, run: () => copyText(text) },
    canManage && { label: "Delete", icon: Trash2, run: onDelete },
  ].filter(Boolean);

  return (
    <>
      <div className="message-actions">
        {actions.map(({ label, icon: Icon, run }) => (
          <button key={label} type="button" onClick={run} aria-label={`${label} message`} title={label}>
            <Icon aria-hidden="true" className="h-4 w-4" />
          </button>
        ))}
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger aria-label="Message options" className="message-menu">
          <MoreHorizontal aria-hidden="true" className="h-5 w-5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-auto min-w-40">
          {actions.map(({ label, icon: Icon, run }) => (
            <DropdownMenuItem key={label} onClick={run} className="min-h-11 gap-2.5 px-3 text-[15px]">
              <Icon aria-hidden="true" className="h-4 w-4" />
              {label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
