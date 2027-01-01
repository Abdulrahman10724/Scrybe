import { CalendarDays } from "lucide-react";

import { getMemberName } from "@/lib/person-color";
import { getDueLabel } from "@/lib/tasks/board";
import { cn } from "@/lib/utils";
import { MemberAvatar } from "./MemberAvatar";

// Who an item belongs to and when it is due, on the pages without a status.
// Shows nothing when neither is set.
export function NoteDetails({ task, membersById, className }) {
  const assignee = membersById.get(task.assigneeId);
  const due = getDueLabel(task.dueDate);
  if (!assignee && !due) return null;

  return (
    <span className={cn("flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[14px]", className)}>
      {assignee && (
        <span className="flex min-w-0 items-center gap-1.5">
          <MemberAvatar member={assignee} />
          <span className="truncate">{getMemberName(assignee)}</span>
        </span>
      )}
      {due && (
        <span className="flex items-center gap-1.5 whitespace-nowrap">
          <CalendarDays aria-hidden="true" className="h-4 w-4" />
          {due.text}
        </span>
      )}
    </span>
  );
}
