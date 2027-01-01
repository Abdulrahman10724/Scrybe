import { memo, useState } from "react";
import { Check, ListChecks, ListPlus } from "lucide-react";

import { cn } from "@/lib/utils";
import { getNoteTilt } from "@/lib/canvas/note-paper";
import { isFromCardControls } from "@/lib/tasks/board";
import { TASK_STATUSES } from "@/lib/tasks/config";
import { CardSubtasks } from "./CardSubtasks";
import { MemberSelector } from "./MemberSelector";
import { PrioritySelector } from "./PrioritySelector";
import { TaskDatePicker } from "./TaskDatePicker";

// One action on a clipboard, with everything that can be changed in place. A
// click on the note opens its sheet; while picking several, it selects it.
export const TaskCard = memo(function TaskCard({
  task, members, subtasks, canEdit, selecting, selected, lifted, onOpen, onSelect, onAdd, onUpdate, onStatusChange,
}) {
  const status = TASK_STATUSES.find(({ value }) => value === task.status) || TASK_STATUSES[0];
  const done = status.value === "Completed";
  const editable = canEdit && !selecting;
  // Empty fields are only offered on open tasks; elsewhere they are noise.
  const showEmpty = editable && !done;

  const [listOpen, setListOpen] = useState(null); // null: nobody toggled it yet
  const showList = !selecting && (listOpen ?? (subtasks.length > 0 && !done));
  const finished = subtasks.filter((subtask) => subtask.status === "Completed").length;
  const hasChips = showEmpty || task.priority || task.dueDate || task.assigneeId || subtasks.length > 0;

  const handleClick = (event) => {
    if (isFromCardControls(event)) return;
    if (selecting) onSelect(task.id);
    else onOpen(task.id);
  };

  return (
    <article
      onClick={handleClick}
      style={{ "--tilt": `${getNoteTilt(task.id) * 0.6}deg` }}
      className={cn(
        "task-note cursor-pointer p-3.5",
        task.priority === "Urgent" && !done && "is-urgent",
        done && "is-done",
        selected && "is-selected",
        lifted && "is-lifted",
      )}
    >
      {done && !selecting && <span aria-hidden="true" className="done-stamp">Done</span>}
      {selecting && (
        <span aria-hidden="true" className="absolute right-2.5 top-2.5 grid h-6 w-6 place-items-center rounded-[3px] border-2 border-current bg-white">
          {selected && <Check className="h-4 w-4" strokeWidth={3} />}
        </span>
      )}

      <h3 className={cn("font-hand text-[17px] font-medium leading-snug", selecting ? "pr-9" : done && "pr-20 md:pr-14 lg:pr-20")}>
        <button type="button" aria-pressed={selecting ? selected : undefined} className="line-clamp-4 w-full cursor-pointer break-words text-left">
          {task.title}
        </button>
      </h3>
      {task.description && <p className="mt-1 line-clamp-2 break-words text-[14px] leading-snug">{task.description}</p>}

      {showList && (
        <CardSubtasks
          subtasks={subtasks}
          canEdit={editable}
          autoFocus={listOpen === true && subtasks.length === 0}
          onOpen={onOpen}
          onAdd={(title) => onAdd({ title, type: "Action", status: "To Do", parentTaskId: task.id })}
          onStatusChange={onStatusChange}
        />
      )}

      {(hasChips || editable) && (
        <div data-no-drag className="mt-2.5 flex items-end gap-2">
          <div className="-ml-1.5 flex min-w-0 flex-1 flex-wrap items-center gap-0.5">
            {(showEmpty || task.priority) && (
              <PrioritySelector compact value={task.priority} disabled={!editable} onChange={(priority) => onUpdate(task.id, { priority })} />
            )}
            {(showEmpty || task.dueDate) && (
              <TaskDatePicker compact done={done} value={task.dueDate} disabled={!editable} onChange={(dueDate) => onUpdate(task.id, { dueDate })} />
            )}
            {(showEmpty || task.assigneeId) && (
              <MemberSelector compact value={task.assigneeId} members={members} disabled={!editable} onChange={(assigneeId) => onUpdate(task.id, { assigneeId })} />
            )}
            {!selecting && (showEmpty || subtasks.length > 0) && (
              <button
                type="button"
                aria-expanded={showList}
                aria-label={subtasks.length ? `Subtasks, ${finished} of ${subtasks.length} done` : "Add subtasks"}
                title={subtasks.length ? "Show or hide subtasks" : "Add subtasks"}
                onClick={() => setListOpen(!showList)}
                className="card-chip"
              >
                {subtasks.length ? <ListChecks aria-hidden="true" /> : <ListPlus aria-hidden="true" />}
                {subtasks.length > 0 && `${finished}/${subtasks.length}`}
              </button>
            )}
          </div>
          {editable && (
            <button
              type="button"
              aria-label={`${status.next.label}: ${task.title}`}
              onClick={() => onStatusChange(task.id, status.next.status)}
              className="note-button shrink-0"
            >
              {status.next.label}
            </button>
          )}
        </div>
      )}
    </article>
  );
});
