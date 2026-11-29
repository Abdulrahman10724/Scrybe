import { format, formatDistanceToNowStrict, isSameDay, isToday, parseISO } from "date-fns";

// Chat date formatting (components only). Split from workspace-chat.utils.js
// so the Redux store does not load date-fns on every route.

export function groupMessages(messages = []) {
  return messages.map((message, index) => {
    const previous = messages[index - 1];
    const previousDate = previous ? parseISO(previous.createdAt) : null;
    const currentDate = parseISO(message.createdAt);

    const isGrouped = Boolean(
      previous &&
      previous.user.id === message.user.id &&
      currentDate.getTime() - previousDate.getTime() < 5 * 60 * 1000 &&
      isSameDay(previousDate, currentDate)
    );

    return {
      ...message,
      isGrouped,
      showDateSeparator: !previous || !isSameDay(previousDate, currentDate),
      dateLabel: isToday(currentDate) ? "Today" : format(currentDate, "EEEE, MMM d"),
    };
  });
}

export function formatMessageTime(timestamp) {
  if (!timestamp) return "";
  return format(parseISO(timestamp), "h:mm a");
}

export function formatRelativeTime(timestamp) {
  if (!timestamp) return "";
  return formatDistanceToNowStrict(parseISO(timestamp), { addSuffix: true });
}
