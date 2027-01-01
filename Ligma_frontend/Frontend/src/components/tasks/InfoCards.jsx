import { AddNote } from "./AddNote";
import { EmptyPage } from "./EmptyPage";
import { NoteDetails } from "./NoteDetails";

// Background the team should know, on ruled index cards.
export function InfoCards({ tasks, membersById, canEdit, onOpen, onAdd }) {
  return (
    <>
      {(canEdit || tasks.length > 0) && (
        <ul className="on-mat grid grid-cols-1 gap-6 sm:grid-cols-[repeat(auto-fill,minmax(300px,1fr))]">
          {canEdit && (
            <li className="flex">
              <AddNote
                label="Add information"
                placeholder="What should everyone know?"
                className="is-plain"
                onAdd={(data) => onAdd({ ...data, type: "Information" })}
              />
            </li>
          )}
          {tasks.map((info) => (
            <li key={info.id} className="flex">
              <button type="button" onClick={() => onOpen(info.id)} className="index-card">
                <span className="index-card-title line-clamp-3">{info.title}</span>
                {info.description && <span className="index-card-text line-clamp-5">{info.description}</span>}
                <NoteDetails task={info} membersById={membersById} className="order-1 w-full px-[18px] py-2.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {tasks.length === 0 && (
        <div className="paper-sheet mx-auto mt-7 max-w-lg">
          <EmptyPage title="Nothing noted yet">Facts and background from the canvas are kept here, apart from the work.</EmptyPage>
        </div>
      )}
    </>
  );
}
