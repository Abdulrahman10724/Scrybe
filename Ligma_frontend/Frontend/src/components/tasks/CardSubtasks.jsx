import { Check, Plus } from "lucide-react";

import useQuickAdd from "@/hooks/useQuickAdd";
import { cn } from "@/lib/utils";
import { TITLE_MAX_LENGTH } from "@/lib/tasks/config";

// The checklist written on a card itself.
export function CardSubtasks({ subtasks, canEdit, autoFocus, onOpen, onAdd, onStatusChange }) {
  const { title, setTitle, saving, submit } = useQuickAdd(onAdd);

  return (
    <div data-no-drag className="mt-2.5 border-t border-[#14211E]/25 pt-1">
      <ul>
        {subtasks.map((subtask) => {
          const done = subtask.status === "Completed";
          return (
            <li key={subtask.id} className="flex items-start">
              <button
                type="button"
                role="checkbox"
                aria-checked={done}
                aria-label={subtask.title}
                disabled={!canEdit}
                onClick={() => onStatusChange(subtask.id, done ? "To Do" : "Completed")}
                className="card-tick"
              >
                <span>{done && <Check aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={3.5} />}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpen(subtask.id)}
                aria-label={`Open ${subtask.title}`}
                className={cn(
                  "min-w-0 flex-1 cursor-pointer break-words py-1.5 text-left font-hand text-[15px] leading-snug underline-offset-4 hover:underline",
                  done && "line-through",
                )}
              >
                {subtask.title}
              </button>
            </li>
          );
        })}
      </ul>
      {canEdit && (
        <form onSubmit={submit} className="flex items-center">
          <Plus aria-hidden="true" className="mr-2.5 h-[18px] w-[18px] shrink-0" />
          <input
            autoFocus={autoFocus}
            aria-label="New subtask"
            placeholder="Add a subtask"
            maxLength={TITLE_MAX_LENGTH}
            value={title}
            disabled={saving}
            onChange={(event) => setTitle(event.target.value)}
            className="min-h-9 min-w-0 flex-1 bg-transparent font-hand text-[15px] outline-none placeholder:font-sans placeholder:text-[#14211E]/75"
          />
          {title.trim() && (
            <button type="submit" disabled={saving} className="card-chip font-semibold">
              Add
            </button>
          )}
        </form>
      )}
    </div>
  );
}
