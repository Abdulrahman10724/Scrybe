import { format } from "date-fns";

function formatWith(value, pattern) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? format(date, pattern) : null;
}

export const formatDay = (value) => formatWith(value, "MMM d, yyyy");
export const formatDayAndTime = (value) => formatWith(value, "MMM d, yyyy, h:mm\u00a0a");
