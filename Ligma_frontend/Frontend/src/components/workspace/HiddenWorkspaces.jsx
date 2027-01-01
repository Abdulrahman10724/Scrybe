import { useState } from "react";
import { Eye } from "lucide-react";
import { useDispatch } from "react-redux";
import { toast } from "sonner";

import { unhideWorkspace } from "@/redux/workspaceSlice";

export function HiddenWorkspaces({ id, workspaces, loading }) {
  const dispatch = useDispatch();
  const [busyId, setBusyId] = useState(null);

  const unhide = async (workspace) => {
    setBusyId(workspace.id);
    const result = await dispatch(unhideWorkspace(workspace.id));
    setBusyId(null);
    if (unhideWorkspace.fulfilled.match(result)) toast.success(`${workspace.title} is back on your list`);
    else toast.error(result.payload || "It is still hidden. Try again.");
  };

  return (
    <section id={id} aria-label="Hidden workspaces" className="paper-sheet sheet-in is-wide px-4 py-4 sm:px-6">
      <h2 className="text-[17px] font-semibold">Hidden workspaces</h2>
      {workspaces.length === 0 ? (
        <p className="mt-1 text-[15px] text-[color:var(--foreground-muted)]">
          {loading ? "Loading" : "Nothing is hidden. What you hide waits here until you bring it back."}
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-[color:var(--border)]">
          {workspaces.map((workspace) => (
            <li key={workspace.id} className="flex items-center justify-between gap-4 py-2">
              <span className="min-w-0 truncate text-[16px]">{workspace.title}</span>
              <button type="button" disabled={busyId === workspace.id} onClick={() => unhide(workspace)} className="paper-button shrink-0">
                <Eye aria-hidden="true" className="h-4 w-4" />
                Unhide
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
