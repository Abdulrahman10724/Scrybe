// Date formatting helpers live in workspace-chat.format.js (date-fns), so
// the store and services can use these without pulling date-fns in.

const NODE_REFERENCE_PATTERN = /\[\[node:([^|\]]+)\|([^\]]+)\]\]/g;
const MENTION_PATTERN = /(^|\s)@([\w.-]+)/g;

export function normalizeChannel(channel = {}, index = 0) {
  return {
    id: String(channel.id || channel._id || `channel-${index}`),
    name: channel.name || channel.slug || `channel-${index + 1}`,
    description: channel.description || channel.topic || "",
    createdBy: channel.createdBy || channel.userId || null,
    archived: Boolean(channel.archived),
    isDefault: Boolean(channel.isDefault || index === 0),
    unreadCount: Number(channel.unreadCount || 0),
    updatedAt: channel.updatedAt || channel.lastMessageAt || channel.createdAt || new Date().toISOString(),
  };
}

export function extractNodeReferences(content = "") {
  return Array.from(content.matchAll(NODE_REFERENCE_PATTERN)).map((match) => ({
    id: String(match[1]),
    label: match[2],
  }));
}

export function extractMentions(content = "") {
  return Array.from(content.matchAll(MENTION_PATTERN)).map((match) => match[2]);
}

export function normalizeMessage(message = {}) {
  const content = message.content || message.body || message.text || "";
  const createdAt = message.createdAt || message.sentAt || new Date().toISOString();
  const updatedAt = message.updatedAt || message.editedAt || createdAt;
  const sender = message.user || message.sender || {};

  return {
    id: String(message.id || message._id || crypto.randomUUID?.() || `${Date.now()}`),
    channelId: String(message.channelId || message.channel?.id || message.channel?._id || ""),
    content,
    createdAt,
    updatedAt,
    edited: createdAt !== updatedAt,
    user: {
      id: String(sender.id || sender._id || message.userId || message.senderId || "unknown"),
      name: sender.name || message.userName || message.senderName || "Unknown user",
      email: sender.email || message.userEmail || "",
      avatarUrl: sender.avatarUrl || message.avatarUrl || null,
      role: sender.role || message.userRole || message.role || null,
    },
    nodeReferences: message.nodeReferences || message.nodeRefs || extractNodeReferences(content),
    mentions: message.mentions || extractMentions(content),
    pending: Boolean(message.pending),
    failed: Boolean(message.failed),
  };
}

// The server keeps deleted messages, without their text, in the list.
export const normalizeMessages = (messages) =>
  Array.isArray(messages) ? messages.filter((message) => !message.deleted).map(normalizeMessage) : [];

export const MESSAGE_MAX_LENGTH = 4000; // same as the server
const LABEL_MAX_LENGTH = 60;

export function getNodeLabel(node) {
  const text = node.data?.text || node.data?.label || node.name || node.type || "Note";
  const label = String(text).replace(/[[\]|]/g, "").replace(/\s+/g, " ").trim();
  return label.length > LABEL_MAX_LENGTH ? `${label.slice(0, LABEL_MAX_LENGTH).trim()}…` : label || "Note";
}

export function serializeNodeReference(node) {
  return `[[node:${node.id}|${getNodeLabel(node)}]]`;
}

// While someone is writing, a linked note reads "[Book the room]". `links` maps
// those words back to the full reference that is sent.
export function addDraftLink(links, label, reference) {
  let shown = `[${label}]`;
  for (let copy = 2; links[shown] && links[shown] !== reference; copy += 1) shown = `[${label} ${copy}]`;
  return { shown, links: { ...links, [shown]: reference } };
}

export function contentToDraft(content = "") {
  let links = {};
  const text = content.replace(NODE_REFERENCE_PATTERN, (reference, _id, label) => {
    const added = addDraftLink(links, label, reference);
    links = added.links;
    return added.shown;
  });
  return { text, links };
}

export const draftToContent = (text, links) =>
  Object.entries(links).reduce((content, [shown, reference]) => content.replaceAll(shown, () => reference), text);

// Splits text at "@name". Full member names win over the first word alone.
export function splitMentions(text, names = []) {
  const known = names.filter(Boolean).sort((a, b) => b.length - a.length)
    .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const pattern = new RegExp(`(^|\\s)@(${[...known, "[\\p{L}\\p{M}\\p{N}_.-]+"].join("|")})`, "giu");
  const parts = [];
  let end = 0;
  for (const match of text.matchAll(pattern)) {
    const start = match.index + match[1].length;
    if (start > end) parts.push({ text: text.slice(end, start), mention: false });
    end = match.index + match[0].length;
    parts.push({ text: text.slice(start, end), mention: true });
  }
  if (end < text.length) parts.push({ text: text.slice(end), mention: false });
  return parts;
}

export function splitMessageContent(content = "") {
  const parts = [];
  let lastIndex = 0;

  for (const match of content.matchAll(NODE_REFERENCE_PATTERN)) {
    if (match.index > lastIndex) {
      parts.push({ type: "text", value: content.slice(lastIndex, match.index) });
    }

    parts.push({
      type: "node",
      id: String(match[1]),
      label: match[2],
    });

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < content.length) {
    parts.push({ type: "text", value: content.slice(lastIndex) });
  }

  return parts.length ? parts : [{ type: "text", value: content }];
}

export default {
  normalizeChannel,
  normalizeMessage,
  extractNodeReferences,
  extractMentions,
  serializeNodeReference,
  splitMessageContent,
};
