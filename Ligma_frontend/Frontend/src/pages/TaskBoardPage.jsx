import { useCallback, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { Trash2 } from "lucide-react";

import useTaskBoard from "@/hooks/useTaskBoard";
import useWorkspaceRole from "@/hooks/useWorkspaceRole";
import { ActionBoard } from "@/components/tasks/ActionBoard";
import { Clipboard } from "@/components/tasks/Clipboard";
import { DecisionLog } from "@/components/tasks/DecisionLog";
import { DeleteTasksDialog } from "@/components/tasks/DeleteTasksDialog";
import { EmptyPage } from "@/components/tasks/EmptyPage";
import { InfoCards } from "@/components/tasks/InfoCards";
import { QuestionWall } from "@/components/tasks/QuestionWall";
import { ReferenceSheet } from "@/components/tasks/ReferenceSheet";
import { TaskDetails } from "@/components/tasks/TaskDetails";
import { TaskTypeTabs } from "@/components/tasks/TaskTypeTabs";
import { TASK_STATUSES } from "@/lib/tasks/config";
import { countSubtasks, groupSubtasks, isAction, withoutSelectedParents } from "@/lib/tasks/board";

const NOTHING_SELECTED = new Set();

function LoadingBoard() {
  return (
    <div role="status" className="grid gap-x-6 gap-y-12 pt-6 md:grid-cols-3">
      <span className="sr-only">Loading tasks</span>
      {TASK_STATUSES.map(({ value, label }) => (
        <Clipboard key={value} title={label}>
          <div className="skeleton-pulse h-28 bg-[color:var(--surface-hover)]" />
        </Clipboard>
      ))}
    </div>
  );
}

export default function TaskBoardPage() {
  const { id: workspaceId } = useParams();
  const { canEditWorkspace: canEdit } = useWorkspaceRole();
  const { tasks, members, loading, error, reload, actions } = useTaskBoard(workspaceId);

  const [type, setType] = useState("Action");
  const [openId, setOpenId] = useState(null);
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState(NOTHING_SELECTED);
  const [deletingIds, setDeletingIds] = useState([]); // waiting for a yes

  const membersById = useMemo(() => new Map(members.map((member) => [member.userId || member.id, member])), [members]);
  const subtasksByParent = useMemo(() => groupSubtasks(tasks), [tasks]);
  const byType = useMemo(
    () => ({
      Action: tasks.filter((task) => !task.parentTaskId && isAction(task)),
      Decision: tasks.filter((task) => task.type === "Decision"),
      Question: tasks.filter((task) => task.type === "Question"),
      Information: tasks.filter((task) => task.type === "Information"),
      // Any note with a link in it belongs on this sheet too.
      Reference: tasks.filter((task) => task.type === "Reference" || task.metadata?.references?.length),
    }),
    [tasks],
  );
  const counts = useMemo(() => Object.fromEntries(Object.entries(byType).map(([key, list]) => [key, list.length])), [byType]);

  const openTask = tasks.find((task) => task.id === openId);
  const parentTask = openTask?.parentTaskId ? tasks.find((task) => task.id === openTask.parentTaskId) : null;

  const stopSelecting = () => {
    setSelecting(false);
    setSelectedIds(NOTHING_SELECTED);
  };

  const changeType = (next) => {
    setType(next);
    stopSelecting();
  };

  const toggleSelected = useCallback((id) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }, []);

  const confirmDelete = () => {
    withoutSelectedParents(new Set(deletingIds), tasks).forEach(actions.remove);
    setDeletingIds([]);
    setOpenId(null);
    stopSelecting();
  };

  const view = { tasks: byType[type], membersById, canEdit, onOpen: setOpenId, onAdd: actions.add };

  return (
    <div className="mat-floor min-h-full">
      <div className="mx-auto max-w-[1400px] px-3 pb-24 pt-4 sm:px-6">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
          <TaskTypeTabs value={type} counts={counts} onChange={changeType} />
          {canEdit && type === "Action" && byType.Action.length > 1 && !selecting && (
            <button type="button" onClick={() => setSelecting(true)} className="mat-button">
              Select several
            </button>
          )}
        </div>

        <div role="tabpanel" id="task-panel" aria-labelledby={`tab-${type}`}>
          {tasks.length === 0 && loading ? (
            <LoadingBoard />
          ) : tasks.length === 0 && error ? (
            <div className="paper-sheet mx-auto max-w-lg pb-8 text-center">
              <EmptyPage title="The tasks didn't load">{error}</EmptyPage>
              <button type="button" onClick={reload} className="paper-button -mt-6 inline-flex">Try again</button>
            </div>
          ) : (
            <>
              {type === "Action" && (
                <ActionBoard
                  {...view}
                  members={members}
                  subtasksByParent={subtasksByParent}
                  selecting={selecting}
                  selectedIds={selectedIds}
                  onSelect={toggleSelected}
                  onUpdate={actions.update}
                  onStatusChange={actions.setStatus}
                />
              )}
              {type === "Decision" && <DecisionLog {...view} />}
              {type === "Question" && <QuestionWall {...view} />}
              {type === "Information" && <InfoCards {...view} />}
              {type === "Reference" && <ReferenceSheet {...view} />}
            </>
          )}
        </div>
      </div>

      {selecting && (
        <div className="pointer-events-none fixed inset-x-0 bottom-20 z-20 flex justify-center px-3 lg:bottom-6">
          <div role="toolbar" aria-label="Selected tasks" className="tool-tray sheet-in pointer-events-auto flex items-center gap-1 p-1">
            <span role="status" className="px-3 text-[15px]">
              {selectedIds.size ? `${selectedIds.size} selected` : "Click the tasks you want"}
            </span>
            <button type="button" disabled={!selectedIds.size} onClick={() => setDeletingIds([...selectedIds])} className="tray-button">
              <Trash2 aria-hidden="true" className="h-4 w-4" />
              Delete
            </button>
            <button type="button" onClick={stopSelecting} className="tray-button">Cancel</button>
          </div>
        </div>
      )}

      <TaskDetails
        task={openTask}
        parent={parentTask}
        members={members}
        subtasksByParent={subtasksByParent}
        canEdit={canEdit}
        onOpen={setOpenId}
        onClose={() => setOpenId(null)}
        onDelete={(id) => setDeletingIds([id])}
        actions={actions}
      />
      <DeleteTasksDialog
        open={deletingIds.length > 0}
        count={deletingIds.length}
        subtaskCount={deletingIds.reduce((sum, id) => sum + countSubtasks(subtasksByParent, id), 0)}
        onCancel={() => setDeletingIds([])}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
