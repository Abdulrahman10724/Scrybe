import { useEffect, useMemo, useState } from "react";
import { ChevronDown, EyeOff, Plus } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";

import LogoutButton from "@/components/layout/LogoutButton";
import { Button } from "@/components/ui/button";
import CreateWorkspaceDialog from "@/components/workspace/CreateWorkspaceDialog";
import { DashboardHeader } from "@/components/workspace/DashboardHeader";
import DeleteWorkspaceDialog from "@/components/workspace/DeleteWorkspaceDialog";
import { HiddenWorkspaces } from "@/components/workspace/HiddenWorkspaces";
import HideWorkspaceDialog from "@/components/workspace/HideWorkspaceDialog";
import { RecentWorkspaces } from "@/components/workspace/RecentWorkspaces";
import { WorkspaceList } from "@/components/workspace/WorkspaceList";
import { NoWorkspaces, WorkspacesError, WorkspacesLoading } from "@/components/workspace/WorkspaceStates";
import { getRecentWorkspaces } from "@/lib/workspace/workspaces";
import { fetchHiddenWorkspaces, fetchWorkspaces } from "@/redux/workspaceSlice";

export default function DashboardPage() {
  const dispatch = useDispatch();
  const { list, hiddenList, loading, hiddenLoading, error } = useSelector((state) => state.workspace);
  const currentUserId = useSelector((state) => state.auth.user?.id);
  const [showHidden, setShowHidden] = useState(false);
  const [dialog, setDialog] = useState(null); // "create" | "hide" | "delete"
  const [target, setTarget] = useState(null); // the workspace to hide or delete

  useEffect(() => {
    dispatch(fetchWorkspaces());
    dispatch(fetchHiddenWorkspaces());
  }, [dispatch]);

  const recent = useMemo(() => getRecentWorkspaces(list), [list]);

  const openCreate = () => setDialog("create");
  const openFor = (name) => (workspace) => {
    setTarget(workspace);
    setDialog(name);
  };
  const dialogProps = (name) => ({ open: dialog === name, onOpenChange: (open) => setDialog(open ? name : null) });
  const actions = { currentUserId, onHide: openFor("hide"), onDelete: openFor("delete") };

  const isEmpty = list.length === 0;

  return (
    <div className="min-h-dvh bg-[color:var(--background)] text-[color:var(--foreground)]">
      <DashboardHeader />
      <main className="mx-auto grid w-full max-w-6xl gap-8 px-3 pb-20 pt-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
          <h1 className="text-[30px] font-semibold leading-tight tracking-tight">My workspaces</h1>
          <div className="flex flex-wrap items-center gap-2">
            <LogoutButton />
            <button
              type="button"
              onClick={() => setShowHidden((shown) => !shown)}
              aria-expanded={showHidden}
              aria-controls="hidden-workspaces"
              className="paper-button"
            >
              <EyeOff aria-hidden="true" className="h-4 w-4" />
              Hidden{hiddenList.length > 0 && ` (${hiddenList.length})`}
              <ChevronDown aria-hidden="true" className={`h-4 w-4 transition-transform ${showHidden ? "rotate-180" : ""}`} />
            </button>
            <Button size="lg" onClick={openCreate} className="text-[15px]">
              <Plus aria-hidden="true" />
              New workspace
            </Button>
          </div>
        </div>

        {showHidden && <HiddenWorkspaces id="hidden-workspaces" workspaces={hiddenList} loading={hiddenLoading} />}

        {error && <WorkspacesError error={error} onRetry={() => dispatch(fetchWorkspaces())} />}
        {isEmpty && loading && <WorkspacesLoading />}
        {isEmpty && !loading && !error && <NoWorkspaces onCreate={openCreate} />}

        {!isEmpty && (
          <>
            <section aria-labelledby="recent-workspaces">
              <h2 id="recent-workspaces" className="mb-3 text-[20px] font-semibold">Recent</h2>
              <RecentWorkspaces workspaces={recent} onCreate={openCreate} {...actions} />
            </section>
            <WorkspaceList workspaces={list} {...actions} />
          </>
        )}
      </main>

      <CreateWorkspaceDialog {...dialogProps("create")} />
      <HideWorkspaceDialog workspace={target} {...dialogProps("hide")} />
      <DeleteWorkspaceDialog workspace={target} {...dialogProps("delete")} />
    </div>
  );
}
