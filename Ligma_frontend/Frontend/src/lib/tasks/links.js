// Same idea as the backend's reference regex: full links and bare www ones.
const URL_PATTERN = /(https?:\/\/[^\s"'<>]+)|(www\.[^\s"'<>]+\.[^\s"'<>]+)/g;

const toHref = (url) => (/^https?:\/\//i.test(url) ? url : `https://${url}`);

const getKey = (url) =>
  url.trim().replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/+$/, "").toLowerCase();

function parseLink(url) {
  const href = toHref(url);
  try {
    const { hostname, pathname, search } = new URL(href);
    return { href, host: hostname.replace(/^www\./, ""), path: `${pathname}${search}`.replace(/\/$/, "") };
  } catch {
    return { href, host: url, path: "" };
  }
}

// Every link in a task's text plus the ones the server found, without repeats.
export function getTaskLinks(task) {
  const text = [task.title, task.description].filter(Boolean).join("\n");
  const urls = [...(text.match(URL_PATTERN) || []), ...(task.metadata?.references || [])];
  const links = new Map();
  for (const url of urls) {
    if (typeof url !== "string" || !getKey(url) || links.has(getKey(url))) continue;
    links.set(getKey(url), parseLink(url.trim()));
  }
  return [...links.values()];
}

// What the note says besides the links themselves.
export const getTextWithoutLinks = (text = "") => text.replace(URL_PATTERN, "").replace(/\s+/g, " ").trim();
