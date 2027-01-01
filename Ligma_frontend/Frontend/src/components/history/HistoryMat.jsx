import { useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { format, formatDistanceToNowStrict } from "date-fns";

import { MemberAvatar } from "@/components/tasks/MemberAvatar";
import { describeEvent } from "@/lib/history/describe";
import { indexToPercent } from "@/lib/history/tape";
import { pause, play, seekToEnd, seekToIndex, selectReplay } from "@/replay/replaySlice";
import ReplayCanvas from "@/replay/components/ReplayCanvas";
import { ReplayControls } from "./ReplayControls";
import { TapeMeasure } from "./TapeMeasure";

const KINDS = [["canvas", "Canvas"], ["task", "Tasks"], ["delete", "Deleted"]];

// Who did what at the current moment, over the mat.
function Clock({ entry, isAtEnd }) {
  if (!entry) {
    return (
      <div className="history-clock">
        <p className="clock-time">Start</p>
        <p className="text-[16px]">Before the first change. Press Play to watch the desk fill up.</p>
      </div>
    );
  }
  const { event, action, quote, detail } = entry;
  const date = new Date(event.createdAt);
  return (
    <div className="history-clock">
      <p className="flex items-baseline gap-3">
        <time dateTime={event.createdAt} className="clock-time">{format(date, "h:mm a")}</time>
        <span className="text-[15px] leading-tight">
          <span className="block">{format(date, "EEEE, MMMM d, yyyy")}</span>
          <span className="block">{formatDistanceToNowStrict(date, { addSuffix: true })}{isAtEnd && ", the latest change"}</span>
        </span>
      </p>
      <div className="mt-2 flex items-start gap-2.5">
        <MemberAvatar member={event.user || {}} />
        <p className="min-w-0 text-[16px] leading-snug">
          <strong className="font-semibold" title={event.user?.email}>{event.user?.name || "Someone"}</strong> {action}
          {quote && <span className="line-clamp-1 font-[family-name:var(--font-hand)]">{quote}</span>}
          {(detail || event.user?.email) && (
            <span className="line-clamp-1 text-[14px]">{[detail, event.user?.email].filter(Boolean).join(", ")}</span>
          )}
        </p>
      </div>
    </div>
  );
}

// The canvas at one moment of its history, with the tape to move through it.
export function HistoryMat({ entries }) {
  const dispatch = useDispatch();
  const { error, events, index, isPlaying, total, windowStart } = useSelector(selectReplay);
  const isAtEnd = index >= total - 1;

  const entry = useMemo(() => {
    const event = events[index - windowStart];
    return entries.find((item) => item.index === index) || (event ? { index, event, ...describeEvent(event) } : null);
  }, [entries, events, index, windowStart]);

  // Escape leaves the past.
  useEffect(() => {
    if (isAtEnd) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !event.defaultPrevented && !event.target.closest?.("input[type=search], [role=dialog], [role=menu]")) dispatch(seekToEnd());
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [dispatch, isAtEnd]);

  const valueText = entry
    ? `Change ${index + 1} of ${total}, ${format(new Date(entry.event.createdAt), "MMM d, h:mm a")}, ${entry.event.user?.name || "Someone"} ${entry.action}`
    : `Before the first of ${total} changes`;

  return (
    <section aria-label="Canvas at this moment" className="history-mat">
      <ReplayCanvas changedNodeId={isAtEnd && !isPlaying ? null : entry?.event.nodeId} />
      <Clock entry={entry} isAtEnd={isAtEnd} />

      <div className="tape-dock">
        <div className="tape-case">
          <button type="button" onClick={() => dispatch(isPlaying ? pause() : play())}>
            {isPlaying ? "Pause" : isAtEnd ? "Play" : "Play on"}
          </button>
        </div>
        <TapeMeasure
          entries={entries}
          index={index}
          total={total}
          valueText={valueText}
          onSeek={(target) => {
            dispatch(pause());
            dispatch(seekToIndex(target));
          }}
        />
        <div className="tape-controls">
          <ReplayControls />
          <p className="text-[14px] tabular-nums">
            {index < 0 ? `Start of ${total} changes` : `Change ${index + 1} of ${total}`} ({Math.round(indexToPercent(index, total))}%)
          </p>
          <ul aria-label="Marks under the tape" className="flex gap-3.5 text-[14px]">
            {KINDS.map(([kind, label]) => (
              <li key={kind} className="flex items-center gap-1.5">
                <span aria-hidden="true" className={`kind-key is-${kind}`} />
                {label}
              </li>
            ))}
          </ul>
          <p className="text-[14px]">Read only</p>
        </div>
        {error && <p role="alert" className="col-span-full px-4 pb-3 text-[15px]">That part didn&apos;t load. Try the tape again.</p>}
      </div>
    </section>
  );
}
