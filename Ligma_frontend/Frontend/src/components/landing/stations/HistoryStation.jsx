import { useMemo, useState } from "react";
import { format } from "date-fns";
import { useMotionValueEvent } from "motion/react";

import { TapeMeasure } from "@/components/history/TapeMeasure";
import { MY_NOTE_ID, toTapeEntries } from "@/lib/landing/desk";
import { DeskScene } from "../DeskScene";

const MOVED = 0.015;

// Scrolling pulls the tape: back to the empty mat, then forward to now.
function restToIndex(rest, total) {
  const back = Math.min(1, Math.max(0, (rest - 0.12) / 0.36));
  const forward = Math.min(1, Math.max(0, (rest - 0.56) / 0.34));
  return Math.round((total - 1) - total * (back - forward));
}

export function HistoryStation({ events, sceneSize, boardWidth, rest, isActive, noteText }) {
  const total = events.length;
  const entries = useMemo(() => toTapeEntries(events), [events]);
  const [moment, setMoment] = useState({ index: null, rest: 0 });
  const index = Math.min(total - 1, moment.index ?? total - 1);
  const event = events[index];

  useMotionValueEvent(rest, "change", (value) => {
    if (!isActive || Math.abs(value - moment.rest) < MOVED) return;
    setMoment({ index: restToIndex(value, total), rest: value });
  });

  const time = event ? format(event.at, "h:mm:ss a") : "";
  const label = event ? `${event.who} ${event.what}` : "The empty mat";
  const scale = sceneSize.width ? boardWidth / sceneSize.width : 0;
  const mine = events.at(-1).items.find(({ id }) => id === MY_NOTE_ID);
  const slotWidth = (mine?.width ?? 0) * scale;
  const slotHeight = (mine?.height ?? 0) * scale;

  return (
    <>
      <div className="history-copy">
        <div className="station-copy">
          <h2>Pull the day back</h2>
          <p className="lead">Every move is kept. This is the real tape of what you did on this page, and nothing of it left your browser.</p>
        </div>
        <div className="moment" aria-live="off">
          <p className="clock-time">{time || "Before"}</p>
          <p className="mt-2 font-[family-name:var(--font-hand)] text-[20px]">{label}</p>
        </div>
      </div>

      <div className="history-board" style={{ width: boardWidth, height: sceneSize.height * scale }}>
        <div style={{ width: sceneSize.width, height: sceneSize.height, transform: `scale(${scale})`, transformOrigin: "0 0" }}>
          <DeskScene items={event?.items ?? []} size={sceneSize} />
        </div>
        {mine && (
          <span
            data-note-slot=""
            data-tilt={mine.tilt}
            aria-hidden="true"
            className="pointer-events-none absolute"
            style={{ left: mine.fx * boardWidth - slotWidth / 2, top: mine.fy * sceneSize.height * scale - slotHeight / 2, width: slotWidth, height: slotHeight }}
          />
        )}
      </div>

      <div className="history-tape">
        <TapeMeasure entries={entries} index={index} total={total} valueText={`${label} ${time}`} onSeek={(next) => setMoment({ index: next, rest: rest.get() })} />
      </div>
      <p className="sr-only">Your note reads: {noteText}</p>
    </>
  );
}
