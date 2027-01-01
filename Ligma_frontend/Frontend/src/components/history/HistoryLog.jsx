import { useEffect, useMemo, useRef, useState } from "react";
import { format, isSameYear, isToday, isYesterday } from "date-fns";
import { RefreshCw, Search } from "lucide-react";

import { EmptyPage } from "@/components/tasks/EmptyPage";
import { countLog, EVENT_FILTERS, filterLog, findGap, groupLogByDay } from "@/lib/history/log";
import { LoadOlder } from "./LoadOlder";
import { LogEntry } from "./LogEntry";

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;
function getDayLabel(date) {
  if (isToday(date)) return "Today";
  if (isYesterday(date)) return "Yesterday";
  return format(date, isSameYear(date, new Date()) ? "EEEE, MMMM d" : "MMMM d, yyyy");
}

// Keeps the current entry in sight while the tape moves. Only the log itself
// scrolls: on a phone the log is part of the page, which must stay still.
function useFollowCurrent(scrollRef, index) {
  useEffect(() => {
    const scroller = scrollRef.current;
    const entry = scroller?.querySelector(`[data-index="${index}"]`);
    if (!entry || scroller.scrollHeight <= scroller.clientHeight + 1) return;
    const box = scroller.getBoundingClientRect();
    const { top, bottom } = entry.getBoundingClientRect();
    if (top >= box.top + 40 && bottom <= box.bottom) return;
    scroller.scrollBy({ top: top - box.top - box.height / 3 });
  }, [index, scrollRef]);
}

export function HistoryLog({ entries, total, currentIndex, hasMore, isLoadingMore, error, onGoTo, onLoadMore, onRefresh }) {
  const scrollRef = useRef(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const shown = useMemo(() => filterLog(entries, { filter, query }), [entries, filter, query]);
  const counts = useMemo(() => countLog(entries), [entries]);
  const gap = useMemo(() => (hasMore ? findGap(entries) : null), [entries, hasMore]);
  useFollowCurrent(scrollRef, currentIndex);

  const isFiltered = filter !== "all" || query.trim() !== "";
  const newer = gap ? shown.filter((entry) => entry.index >= gap.afterIndex) : shown;
  const older = gap ? shown.filter((entry) => entry.index < gap.afterIndex) : [];

  const renderDays = (list) =>
    groupLogByDay(list).map((day) => (
      <section key={day.key}>
        <h3 className="log-day">{getDayLabel(day.date)}</h3>
        <ol>
          {day.entries.map((entry) => (
            <LogEntry
              key={entry.event.id}
              entry={entry}
              isCurrent={entry.index === currentIndex}
              isAhead={entry.index > currentIndex}
              onGoTo={onGoTo}
            />
          ))}
        </ol>
      </section>
    ));

  return (
    <>
      <div className="grid gap-3 border-b border-[color:var(--border)] px-4 pb-4 pt-3">
        <div className="flex gap-2">
          <label className="paper-field">
            <Search aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span className="sr-only">Search the log</span>
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Person, note or task" />
          </label>
          <button type="button" onClick={onRefresh} aria-label="Load the latest changes" title="Load the latest changes" className="paper-button w-11 shrink-0 justify-center !px-0">
            <RefreshCw aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
        <div role="group" aria-label="Show" className="flex flex-wrap gap-1.5">
          {EVENT_FILTERS.map(({ value, label }) => (
            <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)} className="filter-chip">
              {label}
            </button>
          ))}
        </div>
        <p role="status" className="text-[14px] text-[color:var(--foreground-muted)]">
          {isFiltered
            ? `${shown.length} of ${plural(entries.length, "change")}`
            : `${plural(total, "change")}${counts.total < total ? `, ${counts.total} loaded` : ""}. ${plural(counts.people, "person").replace("persons", "people")}, ${counts.canvas} on the canvas, ${counts.tasks} in tasks.`}
        </p>
      </div>

      <div ref={scrollRef} className="log-scroll">
        {shown.length === 0 && (
          <EmptyPage title="Nothing found">{hasMore ? "Older changes may have it. They load below." : "Try another word or show everything."}</EmptyPage>
        )}
        {renderDays(newer)}
        {gap && <LoadOlder missing={gap.missing} loading={isLoadingMore} error={error} onLoad={onLoadMore} />}
        {renderDays(older)}
        {!gap && shown.length > 0 && !isFiltered && (
          <p className="px-4 py-5 text-center text-[14px] text-[color:var(--foreground-muted)]">This is where it all began.</p>
        )}
      </div>
    </>
  );
}
