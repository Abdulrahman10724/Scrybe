import { useMemo } from "react";
import { ArrowUpRight } from "lucide-react";

import { getTaskLinks, getTextWithoutLinks } from "@/lib/tasks/links";
import { AddNote } from "./AddNote";
import { EmptyPage } from "./EmptyPage";
import { NoteDetails } from "./NoteDetails";

// Links from every item, with the note each one came from.
export function ReferenceSheet({ tasks, membersById, canEdit, onOpen, onAdd }) {
  const entries = useMemo(
    () => tasks.map((task) => ({ task, links: getTaskLinks(task), text: getTextWithoutLinks(task.title), description: getTextWithoutLinks(task.description || "") })),
    [tasks],
  );

  return (
    <div className="paper-sheet mx-auto max-w-4xl">
      {canEdit && (
        <div className="max-w-md p-4 sm:px-6">
          <AddNote label="Add a link" placeholder="Paste a link, with a few words" onAdd={(data) => onAdd({ ...data, type: "Reference" })} />
        </div>
      )}
      {entries.length === 0 && (
        <EmptyPage title="No links yet">Write a web address in any note on the canvas and it is collected here.</EmptyPage>
      )}
      <ul>
        {entries.map(({ task, links, text, description }) => (
          <li key={task.id} className="grid gap-x-6 gap-y-1 border-t border-[color:var(--border)] px-4 py-3.5 first:border-t-0 sm:grid-cols-2 sm:px-6">
            <div className="grid min-w-0 content-start gap-1">
              {links.map(({ href, host, path }) => (
                <a key={href} href={href} target="_blank" rel="noopener noreferrer" className="group flex min-h-9 min-w-0 items-center gap-1.5">
                  <span className="min-w-0 truncate">
                    <span className="text-[17px] font-semibold text-[color:var(--primary)] group-hover:underline">{host}</span>
                    <span className="text-[14px] text-[color:var(--foreground-muted)]">{path}</span>
                  </span>
                  <ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0 text-[color:var(--primary)]" />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              ))}
            </div>
            <button
              type="button"
              onClick={() => onOpen(task.id)}
              className="min-h-9 cursor-pointer self-start rounded-[3px] text-left font-hand text-[16px] leading-snug underline-offset-4 hover:underline"
            >
              <span className="line-clamp-2 break-words">{text || "Open this note"}</span>
              {description && <span className="mt-1 line-clamp-2 break-words font-sans text-[14px] text-[color:var(--foreground-secondary)]">{description}</span>}
              <NoteDetails task={task} membersById={membersById} className="mt-2 font-sans" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
