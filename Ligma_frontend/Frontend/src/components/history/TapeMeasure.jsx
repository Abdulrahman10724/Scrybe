import { useMemo } from "react";

import { getPaperFill } from "@/lib/canvas/note-paper";
import { getEventKind, getTapeMarks, indexToPercent, pickFlags } from "@/lib/history/tape";

const MAX_KIND_MARKS = 240;

// The whole history as a tape measure, pulled out as far as the current
// event. An invisible range input on top makes it work with any pointer and
// with the keyboard.
export function TapeMeasure({ entries, index, total, valueText, onSeek }) {
  const marks = useMemo(() => getTapeMarks(total), [total]);
  const flags = useMemo(() => pickFlags(entries, total), [entries, total]);
  const kindMarks = useMemo(() => {
    const step = Math.max(1, Math.ceil(total / MAX_KIND_MARKS));
    return entries.filter((entry) => entry.index % step === 0);
  }, [entries, total]);

  return (
    <div className="tape" style={{ "--pulled": `${indexToPercent(index, total)}%` }}>
      <div aria-hidden="true">
        {flags.map((flag, i) => (
          <div
            key={flag.index}
            className={`tape-flag${flag.index > index ? " is-down" : ""}${flag.percent > 66 ? " is-left" : ""}`}
            style={{ left: `${flag.percent}%`, height: `${[30, 64, 98][i % 3]}px` }}
          >
            <span style={{ backgroundColor: getPaperFill(flag.fill) }}>{flag.text}</span>
          </div>
        ))}
        <div className="tape-ribbon">
          {marks.map((mark) => (
            <i key={mark.count} className={mark.label ? "is-long" : undefined} style={{ left: `${mark.percent}%` }}>
              {mark.label && <b>{mark.label}</b>}
            </i>
          ))}
        </div>
        <div className="tape-hook" />
        {kindMarks.map(({ index: at, event }) => (
          <span key={event.id} className={`kind-mark is-${getEventKind(event.eventType)}`} style={{ left: `${indexToPercent(at, total)}%` }} />
        ))}
      </div>
      <input
        type="range"
        min={-1}
        max={total - 1}
        value={index}
        onChange={(event) => onSeek(Number(event.target.value))}
        aria-label="Moment in the history"
        aria-valuetext={valueText}
      />
    </div>
  );
}
