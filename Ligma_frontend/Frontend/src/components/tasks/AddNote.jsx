import { useState } from "react";
import { Plus } from "lucide-react";

import { cn } from "@/lib/utils";
import { DESCRIPTION_MAX_LENGTH, TITLE_MAX_LENGTH } from "@/lib/tasks/config";
import { MemberSelector } from "./MemberSelector";
import { PrioritySelector } from "./PrioritySelector";
import { TaskDatePicker } from "./TaskDatePicker";

const BLANK = { title: "", description: "", priority: null, dueDate: null, assigneeId: null };

// An empty place on the page that turns into a blank note to write on. Given
// `members`, it also asks for a priority, a due date and who does it.
export function AddNote({ label, placeholder, members, onAdd, className }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(BLANK);
  const [saving, setSaving] = useState(false);

  const change = (fields) => setDraft((current) => ({ ...current, ...fields }));
  const close = () => {
    setDraft(BLANK);
    setOpen(false);
  };

  const submit = async (event) => {
    event.preventDefault();
    const title = draft.title.trim();
    if (!title || saving) return;
    setSaving(true);
    const filled = Object.fromEntries(Object.entries(draft).filter(([, value]) => value));
    const saved = await onAdd({ ...filled, title, ...(filled.description && { description: filled.description.trim() }) });
    setSaving(false);
    // Stays open for the next one; a refused note keeps what was written.
    if (saved) setDraft(BLANK);
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) submit(event);
    if (event.key === "Escape") close();
  };

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={cn("add-slot", className)}>
        <Plus aria-hidden="true" className="h-4 w-4" />
        {label}
      </button>
    );
  }

  return (
    <form onSubmit={submit} className={cn("task-note sheet-in w-full p-3.5", className)}>
      <textarea
        autoFocus
        aria-label={label}
        rows={1}
        maxLength={TITLE_MAX_LENGTH}
        value={draft.title}
        placeholder={placeholder}
        onChange={(event) => change({ title: event.target.value.replace(/\n/g, " ") })}
        onKeyDown={handleKeyDown}
        className="field-sizing-content block w-full resize-none bg-transparent font-hand text-[17px] font-medium leading-snug outline-none placeholder:text-[#14211E]/75"
      />
      <textarea
        aria-label="Description"
        rows={1}
        maxLength={DESCRIPTION_MAX_LENGTH}
        value={draft.description}
        placeholder="Description, if it needs one"
        onChange={(event) => change({ description: event.target.value })}
        onKeyDown={handleKeyDown}
        className="field-sizing-content mt-1.5 block w-full resize-none bg-transparent text-[14px] leading-snug outline-none placeholder:text-[#14211E]/75"
      />
      {members && (
        <div className="-ml-1.5 mt-2.5 flex flex-wrap items-center gap-0.5">
          <PrioritySelector compact value={draft.priority} onChange={(priority) => change({ priority })} />
          <TaskDatePicker compact value={draft.dueDate} onChange={(dueDate) => change({ dueDate })} />
          <MemberSelector compact value={draft.assigneeId} members={members} onChange={(assigneeId) => change({ assigneeId })} />
        </div>
      )}
      <div className="mt-2.5 flex justify-end gap-2">
        <button type="button" onClick={close} className="note-button is-quiet">
          Close
        </button>
        <button type="submit" disabled={!draft.title.trim() || saving} className="note-button">
          {saving ? "Adding" : "Add"}
        </button>
      </div>
    </form>
  );
}
