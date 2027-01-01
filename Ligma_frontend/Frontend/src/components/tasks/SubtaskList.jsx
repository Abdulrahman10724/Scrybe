import { Check, ChevronRight, Plus } from "lucide-react";

import useQuickAdd from "@/hooks/useQuickAdd";
import { cn } from "@/lib/utils";
import { TITLE_MAX_LENGTH } from "@/lib/tasks/config";

export function SubtaskList({ subtasks, subtasksByParent, canEdit, onOpen, onAdd, onStatusChange }) {
  const { title, setTitle, saving, submit } = useQuickAdd(onAdd);

  return (
    <section aria-label="Subtasks">
      <h3 className="text-[15px] font-semibold">Subtasks</h3>
      <ul className="mt-1">
        {subtasks.map((subtask) => {
          const done = subtask.status === "Completed";
          const childCount = subtasksByParent.get(subtask.id)?.length || 0;
          return (
            <li key={subtask.id} className="flex items-center border-b border-[color:var(--border)]">
              <button
                type="button"
                role="checkbox"
                aria-checked={done}
                aria-label={subtask.title}
                disabled={!canEdit}
                onClick={() => onStatusChange(subtask.id, done ? "To Do" : "Completed")}
                className="tick-box"
              >
                <span>{done && <Check aria-hidden="true" className="h-4 w-4" strokeWidth={3} />}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpen(subtask.id)}
                aria-label={`Open ${subtask.title}`}
                className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 py-1.5 text-left"
              >
                <span className={cn("min-w-0 flex-1 break-words font-hand text-[16px] leading-snug", done && "text-[color:var(--foreground-muted)] line-through")}>
                  {subtask.title}
                </span>
                {childCount > 0 && <span className="text-[14px] text-[color:var(--foreground-muted)]">{childCount}</span>}
                <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[color:var(--foreground-muted)]" />
              </button>
            </li>
          );
        })}
      </ul>
      {canEdit && (
        <form onSubmit={submit} className="flex items-center gap-1">
          <Plus aria-hidden="true" className="mx-3 h-5 w-5 shrink-0 text-[color:var(--foreground-muted)]" />
          <input
            aria-label="New subtask"
            placeholder="Add a subtask"
            maxLength={TITLE_MAX_LENGTH}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="min-h-11 min-w-0 flex-1 bg-transparent font-hand text-[16px] outline-none placeholder:font-sans placeholder:text-[15px] placeholder:text-[color:var(--foreground-muted)]"
          />
          {title.trim() && (
            <button type="submit" disabled={saving} className="paper-button">
              {saving ? "Adding" : "Add"}
            </button>
          )}
        </form>
      )}
    </section>
  );
}
