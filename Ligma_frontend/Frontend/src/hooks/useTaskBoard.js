import { useCallback, useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";

import { fetchWorkspaceMembers } from "@/redux/memberSlice";
import {
  clearTasks,
  createTask,
  deleteTask,
  fetchTasks,
  optimisticRemove,
  optimisticUpdate,
  patchTaskStatus,
  socketTaskCreated,
  socketTaskDeleted,
  socketTaskUpdated,
  updateTask,
} from "@/redux/taskSlice";
import useSocket from "./useSocket";

// Loads a workspace's tasks, keeps them live and saves every change. Changes
// show at once; if the server refuses one, the list is loaded again.
export default function useTaskBoard(workspaceId) {
  const dispatch = useDispatch();
  const { list: tasks, loading, error } = useSelector((state) => state.tasks);
  const members = useSelector((state) => state.members.list);
  const { on, off } = useSocket({ workspaceId });

  const reload = useCallback(() => dispatch(fetchTasks(workspaceId)), [dispatch, workspaceId]);

  useEffect(() => {
    if (!workspaceId) return undefined;
    const request = reload();
    dispatch(fetchWorkspaceMembers(workspaceId));
    return () => {
      request.abort();
      dispatch(clearTasks());
    };
  }, [dispatch, reload, workspaceId]);

  useEffect(() => {
    const handlers = {
      "tasks:created": (task) => dispatch(socketTaskCreated(task)),
      "tasks:updated": (task) => dispatch(socketTaskUpdated(task)),
      "tasks:deleted": (payload) => dispatch(socketTaskDeleted(payload)),
    };
    for (const [event, handler] of Object.entries(handlers)) on(event, handler);
    return () => {
      for (const [event, handler] of Object.entries(handlers)) off(event, handler);
    };
  }, [dispatch, off, on]);

  // Resolves to true when the server saved the change.
  const save = useCallback(
    async (thunk) => {
      const result = await dispatch(thunk);
      const saved = result.meta.requestStatus === "fulfilled";
      if (!saved) reload();
      return saved;
    },
    [dispatch, reload],
  );

  const actions = useMemo(
    () => ({
      add: async (data) => createTask.fulfilled.match(await dispatch(createTask({ workspaceId, data }))),
      update: (taskId, data) => {
        dispatch(optimisticUpdate({ id: taskId, ...data }));
        return save(updateTask({ workspaceId, taskId, data }));
      },
      setStatus: (taskId, status) => {
        // updatedAt too, so a finished card goes to the top straight away.
        dispatch(optimisticUpdate({ id: taskId, status, updatedAt: new Date().toISOString() }));
        return save(patchTaskStatus({ workspaceId, taskId, status }));
      },
      remove: (taskId) => {
        dispatch(optimisticRemove(taskId));
        return save(deleteTask({ workspaceId, taskId }));
      },
    }),
    [dispatch, save, workspaceId],
  );

  return { tasks, members, loading, error, reload, actions };
}
