import { Plus } from "lucide-react";
import { Link } from "react-router-dom";

import { formatDay } from "@/lib/workspace/format";
import { RECENT_COUNT } from "@/lib/workspace/workspaces";
import { prefetchWorkspaceRoute } from "@/routes/lazyPages";
import { DeskMat } from "./DeskMat";
import { WorkspaceMenu } from "./WorkspaceMenu";

const SHORTCUTS = ["tasks", "chat", "history"];

// The latest workspace lies open and large, the two before it beside it.
export function RecentWorkspaces({ workspaces, currentUserId, onCreate, onHide, onDelete }) {
  return (
    <ul className="recent-desks">
      {workspaces.map((workspace, index) => {
        const large = index === 0;
        const href = `/workspace/${workspace.id}`;
        const created = formatDay(workspace.createdAt);
        return (
          <li key={workspace.id} onMouseEnter={prefetchWorkspaceRoute} onFocus={prefetchWorkspaceRoute}>
            <WorkspaceMenu
              workspace={workspace}
              canDelete={workspace.ownerId === currentUserId}
              onHide={onHide}
              onDelete={onDelete}
              buttonClassName="desk-menu absolute right-4 top-4"
            >
              <DeskMat id={workspace.id} title={workspace.title} description={workspace.description} large={large} className="h-full">
                <div className="mt-auto flex flex-wrap items-center justify-between gap-x-6 gap-y-3 pt-6">
                  <p className="text-[14px]">
                    {workspace.currentUserRole || "Viewer"}
                    {created && `, created ${created}`}
                  </p>
                  <div className="flex items-center gap-1.5">
                    {large &&
                      SHORTCUTS.map((page) => (
                        <Link key={page} to={`${href}/${page}`} className="desk-shortcut hidden capitalize sm:inline-flex">
                          {page}
                        </Link>
                      ))}
                    <Link to={`${href}/canvas`} aria-label={`Open ${workspace.title}`} className="desk-open desk-link">Open</Link>
                  </div>
                </div>
              </DeskMat>
            </WorkspaceMenu>
          </li>
        );
      })}
      {workspaces.length < RECENT_COUNT && (
        <li>
          <button type="button" onClick={onCreate} className="empty-mat">
            <Plus aria-hidden="true" className="h-5 w-5" />
            New workspace
          </button>
        </li>
      )}
    </ul>
  );
}
