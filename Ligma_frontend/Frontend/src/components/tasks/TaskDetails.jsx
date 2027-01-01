import { useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CornerLeftUp, MapPin, Trash2 } from "lucide-react";

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { DESCRIPTION_MAX_LENGTH, TASK_STATUSES, TITLE_MAX_LENGTH } from "@/lib/tasks/config";
import { isAction } from "@/lib/tasks/board";
import { EditableText } from "./EditableText";
import { MemberSelector } from "./MemberSelector";
import { PrioritySelector } from "./PrioritySelector";
import { SubtaskList } from "./SubtaskList";
import { TaskDatePicker } from "./TaskDatePicker";
import { TypeSelector } from "./TypeSelector";

const NO_SUBTASKS = [];

function Field({ label, children }) {
  return (
    <div className="grid grid-cols-[5rem_minmax(0,1fr)] sm:grid-cols-[6.5rem_minmax(0,1fr)] items-center gap-2">
      <span aria-hidden="true" className="text-[14px] text-[color:var(--foreground-muted)] sm:text-[15px]">{label}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

function StatusPicker({ value, onChange, disabled }) {
  return (
    <div role="group" aria-label="Status" className="status-picker">
      {TASK_STATUSES.map((status) => (
        <button
          key={status.value}
          type="button"
          disabled={disabled}
          aria-pressed={status.value === value}
          onClick={() => onChange(status.value)}
        >
          {status.label}
        </button>
      ))}
    </div>
  );
}

// Everything about one item on a single sheet. All five types use it.
export function TaskDetails({ task, parent, members, subtasksByParent, canEdit, onOpen, onClose, onDelete, actions }) {
  const { id: workspaceId } = useParams();
  const sheetRef = useRef(null);
  // Keeps the sheet filled in while it closes.
  const [shown, setShown] = useState(task);
  if (task && task !== shown) setShown(task);

  return (
    <Dialog open={Boolean(task)} onOpenChange={(open) => !open && onClose()}>
      {/* Focus starts on the sheet itself: on a phone the title would open the keyboard. */}
      <DialogContent
        ref={sheetRef}
        initialFocus={sheetRef}
        className="max-h-[calc(100dvh-2rem)] grid-cols-[minmax(0,1fr)] gap-5 overflow-y-auto overflow-x-hidden p-5 sm:max-w-xl sm:p-7"
      >
        {shown && (
          <TaskSheet
            key={shown.id}
            task={shown}
            parent={parent}
            members={members}
            subtasksByParent={subtasksByParent}
            canEdit={canEdit}
            workspaceId={workspaceId}
            onOpen={onOpen}
            onDelete={onDelete}
            actions={actions}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function TaskSheet({ task, parent, members, subtasksByParent, canEdit, workspaceId, onOpen, onDelete, actions }) {
  const subtasks = subtasksByParent.get(task.id) || NO_SUBTASKS;
  const save = (data) => actions.update(task.id, data);

  const changeType = (type) => {
    // An action without a status would not be on any clipboard.
    const needsStatus = type === "Action" && !TASK_STATUSES.some(({ value }) => value === task.status);
    save(needsStatus ? { type, status: "To Do" } : { type });
  };

  return (
    <>
      <DialogTitle className="sr-only">{task.title}</DialogTitle>

      <div className="grid gap-2">
        {parent && (
          <button type="button" onClick={() => onOpen(parent.id)} className="mr-10 flex min-h-8 w-fit max-w-[calc(100%-2.5rem)] cursor-pointer items-center gap-1.5 text-[14px] text-[color:var(--foreground-muted)] underline-offset-4 hover:underline">
            <CornerLeftUp aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span className="truncate">{parent.title}</span>
          </button>
        )}
        <EditableText
          label="Title"
          value={task.title}
          onSave={(title) => save({ title })}
          maxLength={TITLE_MAX_LENGTH}
          required
          singleLine
          readOnly={!canEdit}
          className="w-[calc(100%-1.5rem)] font-hand text-[24px] font-medium leading-tight"
        />
        {(canEdit || task.description) && (
          <EditableText
            label="Description"
            value={task.description}
            placeholder="Add a description"
            onSave={(description) => save({ description })}
            maxLength={DESCRIPTION_MAX_LENGTH}
            readOnly={!canEdit}
            className="text-[16px] leading-normal"
          />
        )}
      </div>

      <div className="grid gap-1.5">
        <Field label="Type">
          <TypeSelector value={task.type} onChange={changeType} disabled={!canEdit} />
        </Field>
        {isAction(task) && (
          <Field label="Status">
            <StatusPicker value={task.status || "To Do"} onChange={(status) => actions.setStatus(task.id, status)} disabled={!canEdit} />
          </Field>
        )}
        <Field label="Priority">
          <PrioritySelector value={task.priority} onChange={(priority) => save({ priority })} disabled={!canEdit} />
        </Field>
        <Field label="Due date">
          <TaskDatePicker value={task.dueDate} onChange={(dueDate) => save({ dueDate })} disabled={!canEdit} />
        </Field>
        <Field label="Assigned to">
          <MemberSelector value={task.assigneeId} members={members} onChange={(assigneeId) => save({ assigneeId })} disabled={!canEdit} />
        </Field>
      </div>

      {(subtasks.length > 0 || (canEdit && isAction(task))) && (
        <SubtaskList
          subtasks={subtasks}
          subtasksByParent={subtasksByParent}
          canEdit={canEdit}
          onOpen={onOpen}
          onAdd={(title) => actions.add({ title, type: "Action", status: "To Do", parentTaskId: task.id })}
          onStatusChange={actions.setStatus}
        />
      )}

      {(task.nodeId || canEdit) && (
        <div className="flex flex-wrap items-center gap-2 border-t border-[color:var(--border)] pt-4">
          {task.nodeId && (
            <Link to={`/workspace/${workspaceId}/canvas?node=${task.nodeId}`} className="paper-button">
              <MapPin aria-hidden="true" className="h-4 w-4" />
              Show on the canvas
            </Link>
          )}
          {canEdit && (
            <button type="button" onClick={() => onDelete(task.id)} className="paper-button is-danger ml-auto">
              <Trash2 aria-hidden="true" className="h-4 w-4" />
              Delete
            </button>
          )}
        </div>
      )}
    </>
  );
}
