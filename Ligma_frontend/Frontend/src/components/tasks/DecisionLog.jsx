import { useMemo } from "react";
import { format } from "date-fns";

import { groupByDay } from "@/lib/tasks/board";
import { AddNote } from "./AddNote";
import { EmptyPage } from "./EmptyPage";
import { NoteDetails } from "./NoteDetails";

// What the team agreed on, written down by date like a logbook.
export function DecisionLog({ tasks, membersById, canEdit, onOpen, onAdd }) {
  const days = useMemo(() => groupByDay(tasks), [tasks]);

  return (
    <div className="paper-sheet logbook mx-auto max-w-4xl">
      {canEdit && (
        <div className="logbook-row">
          <span />
          <div className="max-w-md py-4 pr-4">
            <AddNote label="Add a decision" placeholder="What did you decide?" onAdd={(data) => onAdd({ ...data, type: "Decision" })} />
          </div>
        </div>
      )}
      {days.length === 0 && (
        <EmptyPage title="No decisions yet">When someone writes what the team decided on the canvas, it is logged here.</EmptyPage>
      )}
      {days.map(({ key, date, tasks: decisions }) => (
        <section key={key} className="logbook-row border-t border-[color:var(--border)]" aria-label={date ? format(date, "MMMM d, yyyy") : "No date"}>
          <div aria-hidden="true" className="px-2 pt-4 text-center sm:px-4">
            {date && (
              <>
                <p className="text-[30px] font-semibold leading-none">{format(date, "d")}</p>
                <p className="mt-1 text-[14px] text-[color:var(--foreground-muted)]">{format(date, "MMM yyyy")}</p>
              </>
            )}
          </div>
          <ul className="min-w-0 py-1.5">
            {decisions.map((decision) => (
              <li key={decision.id}>
                <button type="button" onClick={() => onOpen(decision.id)} className="paper-row">
                  <span className="break-words font-hand text-[19px] font-medium leading-snug">{decision.title}</span>
                  {decision.description && (
                    <span className="mt-1 line-clamp-2 text-[15px] text-[color:var(--foreground-secondary)]">{decision.description}</span>
                  )}
                  <NoteDetails task={decision} membersById={membersById} className="mt-2" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
