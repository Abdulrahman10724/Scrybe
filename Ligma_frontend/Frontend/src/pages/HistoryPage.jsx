import { useCallback, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { Link, useParams } from "react-router-dom";

import { EmptyPage } from "@/components/tasks/EmptyPage";
import { HistoryLog } from "@/components/history/HistoryLog";
import { HistoryMat } from "@/components/history/HistoryMat";
import { TasksThen } from "@/components/history/TasksThen";
import useReplayPlayback from "@/hooks/useReplayPlayback";
import useWorkspaceHistory from "@/hooks/useWorkspaceHistory";
import { pause, seekToIndex } from "@/replay/replaySlice";

const TABS = [
  { value: "log", label: "Log" },
  { value: "tasks", label: "Tasks then" },
];

export default function HistoryPage() {
  const { id: workspaceId } = useParams();
  const dispatch = useDispatch();
  const tabsRef = useRef(null);
  const [tab, setTab] = useState("log");
  const history = useWorkspaceHistory(workspaceId);
  const { replay, entries } = history;
  useReplayPlayback();

  const goTo = useCallback(
    (index) => {
      dispatch(pause());
      dispatch(seekToIndex(index));
    },
    [dispatch],
  );

  if (replay.status === "error" || (replay.status === "ready" && replay.total === 0)) {
    const failed = replay.status === "error";
    return (
      <div className="mat-floor grid h-full place-items-center p-4">
        <div className="paper-sheet w-full max-w-md pb-10 text-center">
          <EmptyPage title={failed ? "The history didn't load" : "Nothing has happened yet"}>
            {failed ? replay.error : "Every note and task change on this desk is kept here, and you can play them back."}
          </EmptyPage>
          {failed ? (
            <button type="button" onClick={history.refresh} className="paper-button">Try again</button>
          ) : (
            <Link to={`/workspace/${workspaceId}/canvas`} className="paper-button">Go to the canvas</Link>
          )}
        </div>
      </div>
    );
  }

  const moveTab = (event) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const next = TABS.findIndex(({ value }) => value !== tab);
    setTab(TABS[next].value);
    tabsRef.current.children[next].focus();
  };

  return (
    <div className="history-page">
      <h1 className="sr-only">History</h1>
      {history.isLoading ? (
        <div role="status" className="history-mat mat-floor grid place-items-center">
          <p className="text-[16px] text-[color:var(--mat-ink)]">Loading the history</p>
        </div>
      ) : (
        <HistoryMat entries={entries} />
      )}

      <aside aria-label="Log and tasks" className="history-sheet paper-sheet">
        <div ref={tabsRef} role="tablist" aria-label="Show" onKeyDown={moveTab} className="sheet-tabs">
          {TABS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              role="tab"
              id={`history-tab-${value}`}
              aria-selected={tab === value}
              aria-controls="history-panel"
              tabIndex={tab === value ? 0 : -1}
              onClick={() => setTab(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <div id="history-panel" role="tabpanel" aria-labelledby={`history-tab-${tab}`} className="flex min-h-0 flex-1 flex-col">
          {history.isLoading ? (
            <div aria-hidden="true" className="grid gap-5 p-4">
              {[70, 55, 80, 60].map((width) => (
                <span key={width} className="skeleton-pulse h-10 rounded-[3px] bg-[color:var(--surface-hover)]" style={{ width: `${width}%` }} />
              ))}
            </div>
          ) : tab === "log" ? (
            <HistoryLog
              entries={entries}
              total={replay.total}
              currentIndex={replay.index}
              hasMore={history.hasMore}
              isLoadingMore={history.isLoadingMore}
              error={history.logError}
              onGoTo={goTo}
              onLoadMore={history.loadMore}
              onRefresh={history.refresh}
            />
          ) : (
            <TasksThen />
          )}
        </div>
      </aside>
    </div>
  );
}
