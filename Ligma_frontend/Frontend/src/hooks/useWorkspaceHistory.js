import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

import { buildLog, findTopIndex } from "@/lib/history/log";
import { fetchMoreEvents, fetchWorkspaceEvents } from "@/redux/eventSlice";
import { closeReplay, openReplayAtEnd, selectReplay } from "@/replay/replaySlice";

const NO_EVENTS = [];

// Loads the log and the replay of a workspace and joins them: every entry
// knows its place in the whole history, so the tape can go there.
export default function useWorkspaceHistory(workspaceId) {
  const dispatch = useDispatch();
  const log = useSelector((state) => state.events);
  const replay = useSelector(selectReplay);
  const { events: windowEvents, windowStart, baseState } = replay;
  const events = log.workspaceId === workspaceId ? log.events : NO_EVENTS;

  const refresh = useCallback(() => {
    if (!workspaceId) return undefined;
    dispatch(openReplayAtEnd(workspaceId));
    return dispatch(fetchWorkspaceEvents({ workspaceId }));
  }, [dispatch, workspaceId]);

  useEffect(() => {
    const request = refresh();
    return () => {
      request?.abort();
      dispatch(closeReplay());
    };
  }, [dispatch, refresh]);

  // Kept after the replay has moved to a stretch the log has not loaded.
  const [top, setTop] = useState(null);
  const foundIndex = findTopIndex(events, windowEvents, windowStart);
  if (foundIndex !== null && (top?.id !== events[0].id || top.index !== foundIndex)) {
    setTop({ id: events[0].id, index: foundIndex });
  }
  const topIndex = top && top.id === events[0]?.id ? top.index : null;

  const entries = useMemo(
    () => buildLog({ events, topIndex, windowEvents, windowStart, baseState }),
    [baseState, events, topIndex, windowEvents, windowStart],
  );

  return {
    replay,
    entries,
    isLoading: replay.status === "idle" || replay.status === "loading",
    isLoadingMore: log.loadingMore,
    hasMore: Boolean(log.nextCursor),
    logError: log.error,
    refresh,
    loadMore: useCallback(() => dispatch(fetchMoreEvents({ workspaceId })), [dispatch, workspaceId]),
  };
}
