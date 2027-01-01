import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { DayPicker } from "react-day-picker";
import { format, isThisYear, isValid, startOfToday } from "date-fns";
import "react-day-picker/style.css";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { getDueLabel } from "@/lib/tasks/board";

// `compact` is the small version on a card, which says "Today" or "2 days late".
export function TaskDatePicker({ value, onChange, disabled, compact, done }) {
  const [open, setOpen] = useState(false);
  const parsed = value ? new Date(value) : null;
  const date = parsed && isValid(parsed) ? parsed : null;
  const due = getDueLabel(value, { done });
  const fullLabel = date ? format(date, isThisYear(date) ? "EEE, MMM d" : "MMM d, yyyy") : "No due date";

  const pick = (next) => {
    onChange(next ? next.toISOString() : null);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        type="button"
        disabled={disabled}
        aria-label={`Due date: ${fullLabel}${due?.late ? `, ${due.text}` : ""}`}
        title={compact ? `Due date: ${fullLabel}` : undefined}
        className={cn(compact ? "card-chip" : "field-button", compact && due?.late && "is-late")}
      >
        <CalendarDays aria-hidden="true" className="h-4 w-4 shrink-0" />
        {compact ? due?.text : <span className="truncate">{fullLabel}</span>}
      </PopoverTrigger>
      <PopoverContent align="start" className="task-date-picker !w-auto !p-3">
        <DayPicker
          mode="single"
          defaultMonth={date || undefined}
          selected={date || undefined}
          disabled={{ before: startOfToday() }}
          showOutsideDays
          onSelect={pick}
        />
        {date && (
          <button type="button" onClick={() => pick(null)} className="paper-button justify-center">
            Remove the date
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}
