import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Link } from "react-router-dom";

import { EmptyPage } from "@/components/tasks/EmptyPage";
import { getPersonColor } from "@/lib/person-color";
import { formatDay } from "@/lib/workspace/format";
import { searchWorkspaces } from "@/lib/workspace/workspaces";
import { prefetchWorkspaceRoute } from "@/routes/lazyPages";
import { WorkspaceMenu } from "./WorkspaceMenu";

function WorkspaceRow({ workspace, ...menu }) {
  return (
    <li onMouseEnter={prefetchWorkspaceRoute} onFocus={prefetchWorkspaceRoute}>
      <WorkspaceMenu workspace={workspace} {...menu} buttonClassName="desk-menu is-on-paper absolute right-3 top-1/2 -translate-y-1/2">
        <div className="desk-row">
          <span aria-hidden="true" className="desk-swatch" style={{ backgroundColor: getPersonColor(workspace.id) }} />
          <div className="min-w-0">
            <Link to={`/workspace/${workspace.id}/canvas`} className="desk-link block truncate text-[17px] font-semibold">
              {workspace.title}
            </Link>
            <p className="truncate text-[15px] text-[color:var(--foreground-muted)]">{workspace.description || "No description"}</p>
          </div>
          <p className="desk-row-facts">
            <span>{workspace.currentUserRole || "Viewer"}</span>
            <span>{formatDay(workspace.createdAt)}</span>
          </p>
        </div>
      </WorkspaceMenu>
    </li>
  );
}

export function WorkspaceList({ workspaces, currentUserId, onHide, onDelete }) {
  const [query, setQuery] = useState("");
  const shown = useMemo(() => searchWorkspaces(workspaces, query), [workspaces, query]);

  return (
    <section aria-labelledby="all-workspaces" className="paper-sheet">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b-2 border-[color:var(--foreground)] px-4 pb-4 pt-5 sm:px-6">
        <h2 id="all-workspaces" className="text-[20px] font-semibold">
          All workspaces <span className="font-normal text-[color:var(--foreground-muted)]">{workspaces.length}</span>
        </h2>
        <label className="paper-field basis-full sm:max-w-72 sm:basis-auto">
          <Search aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span className="sr-only">Search workspaces</span>
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name or description" />
        </label>
      </div>
      {shown.length === 0 ? (
        <EmptyPage title="Nothing found">No workspace matches “{query.trim()}”.</EmptyPage>
      ) : (
        <ul>
          {shown.map((workspace) => (
            <WorkspaceRow
              key={workspace.id}
              workspace={workspace}
              canDelete={workspace.ownerId === currentUserId}
              onHide={onHide}
              onDelete={onDelete}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
