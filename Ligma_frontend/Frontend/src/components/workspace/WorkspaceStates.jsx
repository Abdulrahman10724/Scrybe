import { Plus } from "lucide-react";

export function NoWorkspaces({ onCreate }) {
  return (
    <div className="desk-mat is-large items-start justify-center">
      <h2 className="masking-tape -rotate-1 px-4 py-1 text-[24px]">Your first workspace</h2>
      <p className="mt-5 max-w-md text-[17px]">
        A workspace is a shared mat for notes, tasks and chat. Make one, then invite the people you work with.
      </p>
      <button type="button" onClick={onCreate} className="desk-open mt-6">
        <Plus aria-hidden="true" className="h-4 w-4" />
        New workspace
      </button>
    </div>
  );
}

export function WorkspacesLoading() {
  return (
    <div role="status">
      <span className="sr-only">Loading workspaces</span>
      <div className="recent-desks skeleton-pulse">
        {[true, false, false].map((large, index) => (
          <div key={index} className={`desk-mat${large ? " is-large" : ""}`}>
            <span className="masking-tape h-9 w-44 -rotate-1" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function WorkspacesError({ error, onRetry }) {
  return (
    <div role="alert" className="paper-sheet flex flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
      <p className="text-[16px]">{error}</p>
      <button type="button" onClick={onRetry} className="paper-button">Try again</button>
    </div>
  );
}
