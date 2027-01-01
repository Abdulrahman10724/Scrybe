import { memo } from "react";
import { format, formatDistanceToNowStrict } from "date-fns";

import { getPaperFill } from "@/lib/canvas/note-paper";
import { EventIcon } from "./EventIcon";

// One line of the log. Choosing it pulls the tape to that moment.
export const LogEntry = memo(function LogEntry({ entry, isCurrent, isAhead, onGoTo }) {
  const { index, event, action, quote, detail, colors } = entry;
  const date = new Date(event.createdAt);

  return (
    <li>
      <button
        type="button"
        data-index={index}
        aria-current={isCurrent ? "step" : undefined}
        onClick={() => onGoTo(index)}
        className={`log-entry${isAhead ? " is-ahead" : ""}`}
      >
        <span className="pt-px text-right text-[14px] tabular-nums">
          <time dateTime={event.createdAt} title={format(date, "MMM d, yyyy, h:mm:ss a")} className="block">{format(date, "h:mm a")}</time>
          <EventIcon eventType={event.eventType} />
        </span>
        <span className="min-w-0">
          <span className="block">
            <strong className="font-semibold">{event.user?.name || "Someone"}</strong> {action}
          </span>
          {quote && <span className="line-clamp-2 font-[family-name:var(--font-hand)] text-[16px]">{quote}</span>}
          <span className="flex flex-wrap items-center gap-x-1.5 text-[14px] text-[color:var(--foreground-muted)]">
            {colors?.map((color, i) => (
              <span key={i} aria-hidden="true" className="h-3.5 w-3.5 border border-[color:var(--border-strong)]" style={{ backgroundColor: getPaperFill(color) }} />
            ))}
            {detail && <span className="line-clamp-2">{detail},</span>}
            <span>{formatDistanceToNowStrict(date, { addSuffix: true })}</span>
          </span>
        </span>
      </button>
    </li>
  );
});
