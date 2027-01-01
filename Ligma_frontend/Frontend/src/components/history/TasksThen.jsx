import { useMemo } from "react";
import { useSelector } from "react-redux";

import { EmptyPage } from "@/components/tasks/EmptyPage";
import { groupByStatus, groupSubtasks, isAction } from "@/lib/tasks/board";
import { TASK_STATUSES, TASK_TYPES } from "@/lib/tasks/config";
import { selectReplayTasks } from "@/replay/replaySlice";

const getType = (task) => TASK_TYPES.find((type) => type.value === task.type || (type.value === "Information" && task.type === "Info"));

function TaskThen({ task, subtasks }) {
  const type = getType(task);
  return (
    <li className="border-b border-[color:var(--border)] px-4 py-3">
      <p className="break-words font-[family-name:var(--font-hand)] text-[16px] font-medium">{task.title || "Untitled"}</p>
      {task.description && <p className="mt-0.5 line-clamp-3 whitespace-pre-wrap break-words text-[14px]">{task.description}</p>}
      <p className="mt-0.5 text-[14px] text-[color:var(--foreground-muted)]">
        {type?.label || "Action"}
        {task.priority && `, ${task.priority} priority`}
      </p>
      {subtasks?.length > 0 && (
        <ul className="mt-1.5 grid gap-1 border-l-2 border-[color:var(--border-strong)] pl-3 text-[15px]">
          {subtasks.map((subtask) => (
            <li key={subtask.id} className="flex justify-between gap-3">
              <span className="min-w-0 break-words">{subtask.title}</span>
              {subtask.status && (
                <span className="shrink-0 text-[14px] text-[color:var(--foreground-muted)]">
                  {TASK_STATUSES.find(({ value }) => value === subtask.status)?.label || subtask.status}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

// The task list as it was at the tape's moment: actions by status, then the
// other kinds.
export function TasksThen() {
  const tasks = useSelector(selectReplayTasks);
  const subtasks = useMemo(() => groupSubtasks(tasks), [tasks]);
  const groups = useMemo(() => {
    const byStatus = groupByStatus(tasks);
    const others = tasks.filter((task) => !task.parentTaskId && !isAction(task));
    return [
      ...TASK_STATUSES.map(({ value, label }) => ({ label, tasks: byStatus[value] })),
      ...TASK_TYPES.slice(1).map((type) => ({ label: type.plural, tasks: others.filter((task) => getType(task) === type) })),
    ].filter((group) => group.tasks.length > 0);
  }, [tasks]);

  if (groups.length === 0) {
    return <EmptyPage title="No tasks at this moment">They show up here as the tape reaches them.</EmptyPage>;
  }
  return (
    <div className="log-scroll">
      {groups.map((group) => (
        <section key={group.label}>
          <h3 className="log-day">
            {group.label} <span className="font-normal tabular-nums">{group.tasks.length}</span>
          </h3>
          <ul>
            {group.tasks.map((task) => <TaskThen key={task.id} task={task} subtasks={subtasks.get(task.id)} />)}
          </ul>
        </section>
      ))}
    </div>
  );
}
