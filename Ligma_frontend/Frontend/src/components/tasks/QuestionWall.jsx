import { getNoteTilt } from "@/lib/canvas/note-paper";
import { AddNote } from "./AddNote";
import { EmptyPage } from "./EmptyPage";
import { NoteDetails } from "./NoteDetails";

// Open questions stay up on the mat as blue notes until someone settles them.
export function QuestionWall({ tasks, membersById, canEdit, onOpen, onAdd }) {
  return (
    <>
      {(canEdit || tasks.length > 0) && (
        <ul className="on-mat grid grid-cols-1 gap-7 sm:grid-cols-[repeat(auto-fill,minmax(240px,1fr))]">
          {canEdit && (
            <li className="flex">
              <AddNote
                label="Add a question"
                placeholder="What is still open?"
                className="is-question"
                onAdd={(data) => onAdd({ ...data, type: "Question" })}
              />
            </li>
          )}
          {tasks.map((question) => (
            <li key={question.id} className="flex">
              <button
                type="button"
                onClick={() => onOpen(question.id)}
                style={{ "--tilt": `${getNoteTilt(question.id)}deg` }}
                className="task-note is-question flex min-h-44 w-full cursor-pointer flex-col p-4 text-left"
              >
                <span className="line-clamp-6 break-words font-hand text-[19px] font-medium leading-snug">{question.title}</span>
                {question.description && <span className="mt-2 line-clamp-3 text-[15px]">{question.description}</span>}
                <NoteDetails task={question} membersById={membersById} className="mt-auto pt-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {tasks.length === 0 && (
        <div className="paper-sheet mx-auto mt-7 max-w-lg">
          <EmptyPage title="No open questions">Questions written on the canvas show up here until the team settles them.</EmptyPage>
        </div>
      )}
    </>
  );
}
