// One paper colour per person, the same on every screen.
const PERSON_COLORS = ["#9CCBEA", "#FF9A83", "#C9E59B", "#FFD84A", "#E3B7E8", "#FFB868"];

export function getPersonColor(userId) {
  let hash = 0;
  for (const char of String(userId)) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return PERSON_COLORS[hash % PERSON_COLORS.length];
}

export const getMemberName = (member) => member?.name || member?.email || "Someone";
