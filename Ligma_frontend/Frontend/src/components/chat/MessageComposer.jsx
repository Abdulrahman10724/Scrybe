import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AtSign, SendHorizontal, StickyNote } from "lucide-react";

import { MemberAvatar } from "@/components/tasks/MemberAvatar";
import { getPaperFill } from "@/lib/canvas/note-paper";
import { getMemberName } from "@/lib/person-color";
import {
  addDraftLink, draftToContent, getNodeLabel, MESSAGE_MAX_LENGTH, serializeNodeReference,
} from "@/lib/workspace-chat.utils";
import { SuggestionList } from "./SuggestionList";

const MENTION_AT_CURSOR = /(^|\s)@([\p{L}\p{M}\p{N}_.-]*)$/u;
const STOPPED_TYPING_MS = 1200;
const MAX_SUGGESTIONS = 30;

const toMemberItem = (member) => ({
  id: member.userId || member.id,
  label: getMemberName(member),
  hint: member.name ? member.email : "",
  icon: <MemberAvatar member={member} />,
  member,
});
const toNodeItem = (node) => ({
  id: node.id,
  label: getNodeLabel(node),
  hint: node.type === "sticky" ? "" : node.type,
  icon: (
    <span
      aria-hidden="true"
      className="h-6 w-7 shrink-0 shadow-[0_1px_2px_rgba(0,0,0,0.35)]"
      style={{ backgroundColor: node.type === "sticky" ? getPaperFill(node.data?.fill) : "#FDFDFB" }}
    />
  ),
  node,
});

export function MessageComposer({ channelName, sending, members, nodes, onSend, onTyping }) {
  const listId = useId();
  const inputRef = useRef(null);
  const nextCursorRef = useRef(null);
  const typingTimerRef = useRef(null);
  const [draft, setDraft] = useState({ text: "", links: {} });
  const [picker, setPicker] = useState(null); // "people" | "notes"
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [failed, setFailed] = useState(false);

  const items = useMemo(() => {
    const words = query.trim().toLowerCase();
    if (picker === "people") {
      return members.filter((member) => `${member.name} ${member.email}`.toLowerCase().includes(words)).slice(0, MAX_SUGGESTIONS).map(toMemberItem);
    }
    if (picker === "notes") {
      return nodes.filter((node) => `${getNodeLabel(node)} ${node.type}`.toLowerCase().includes(words)).slice(0, MAX_SUGGESTIONS).map(toNodeItem);
    }
    return [];
  }, [members, nodes, picker, query]);

  // Puts the cursor behind what was just inserted.
  useEffect(() => {
    if (nextCursorRef.current === null) return;
    inputRef.current.focus();
    inputRef.current.setSelectionRange(nextCursorRef.current, nextCursorRef.current);
    nextCursorRef.current = null;
  }, [draft]);

  useEffect(() => () => clearTimeout(typingTimerRef.current), []);

  const announceTyping = (isTyping) => {
    clearTimeout(typingTimerRef.current);
    onTyping(isTyping);
    if (isTyping) typingTimerRef.current = setTimeout(() => onTyping(false), STOPPED_TYPING_MS);
  };

  const openPicker = (next, words = "") => {
    setPicker(next);
    setQuery(words);
    setActiveIndex(0);
  };
  const closePicker = () => setPicker(null);

  const handleChange = (event) => {
    const { value, selectionStart } = event.target;
    setDraft((current) => ({ ...current, text: value }));
    setFailed(false);
    announceTyping(value.trim().length > 0);
    const mention = value.slice(0, selectionStart).match(MENTION_AT_CURSOR);
    if (mention) openPicker("people", mention[2]);
    else closePicker();
  };

  const insert = (words, { replace = null, links = draft.links } = {}) => {
    const cursor = inputRef.current.selectionStart;
    let before = draft.text.slice(0, cursor);
    if (replace) before = before.replace(replace, "$1");
    if (before && !/\s$/.test(before)) before += " ";
    const start = `${before}${words} `;
    nextCursorRef.current = start.length;
    setDraft({ text: start + draft.text.slice(cursor).replace(/^ /, ""), links });
    closePicker();
  };

  const pick = (item) => {
    if (item.member) return insert(`@${item.label}`, { replace: MENTION_AT_CURSOR });
    const { shown, links } = addDraftLink(draft.links, item.label, serializeNodeReference(item.node));
    return insert(shown, { links });
  };

  const send = async () => {
    const content = draftToContent(draft.text, draft.links).trim();
    if (!content || sending) return;
    closePicker();
    const sentDraft = draft;
    const sent = await onSend(content);
    // A refused message keeps its text, so nothing has to be typed again.
    setFailed(!sent);
    if (!sent) return;
    setDraft((current) => (current === sentDraft ? { text: "", links: {} } : current));
    announceTyping(false);
    inputRef.current?.focus();
  };

  const handleKeyDown = (event) => {
    if (picker && event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closePicker();
      inputRef.current.focus();
      return;
    }
    if (picker && items.length > 0) {
      const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
      if (step) {
        event.preventDefault();
        setActiveIndex((current) => (current + step + items.length) % items.length);
        return;
      }
      if ((event.key === "Enter" && !event.nativeEvent.isComposing) || (event.key === "Tab" && !event.shiftKey)) {
        event.preventDefault();
        pick(items[activeIndex]);
        return;
      }
    }
    if (event.key !== "Enter" || event.shiftKey || event.target !== inputRef.current) return;
    event.preventDefault();
    if (!event.nativeEvent.isComposing && !event.repeat) send();
  };

  const combobox = {
    role: "combobox",
    "aria-expanded": picker !== null,
    "aria-controls": picker ? listId : undefined,
    "aria-activedescendant": picker && items.length ? `${listId}-${activeIndex}` : undefined,
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
      onKeyDown={handleKeyDown}
      onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && closePicker()}
      className="composer"
    >
      {picker && (
        <SuggestionList
          id={listId}
          label={picker === "people" ? "People" : "Notes on the canvas"}
          items={items}
          activeIndex={activeIndex}
          emptyText={picker === "people" ? "Nobody with that name." : "No note with those words."}
          onPick={pick}
          onHover={setActiveIndex}
        >
          {picker === "notes" && (
            <input
              autoFocus
              {...combobox}
              aria-label="Find a note"
              placeholder="Find a note"
              value={query}
              onChange={(event) => openPicker("notes", event.target.value)}
              className="mb-1.5 min-h-11 w-full border-b border-[color:var(--border-strong)] bg-transparent px-2.5 text-[15px] outline-none placeholder:text-[color:var(--foreground-muted)]"
            />
          )}
        </SuggestionList>
      )}

      {failed && (
        <p role="alert" className="pb-1 text-[14px] text-[color:var(--danger)]">Not sent. Your text is still here, try again.</p>
      )}
      <textarea
        ref={inputRef}
        {...(picker === "notes" ? {} : combobox)}
        aria-label={`Message #${channelName}`}
        rows={1}
        maxLength={MESSAGE_MAX_LENGTH}
        value={draft.text}
        placeholder={`Write to #${channelName}`}
        onChange={handleChange}
        className="composer-input"
      />
      <div className="flex items-center gap-1 pt-2">
        <button
          type="button"
          aria-label="Mention someone"
          title="Mention someone"
          aria-pressed={picker === "people"}
          onClick={() => {
            openPicker(picker === "people" ? null : "people");
            inputRef.current.focus();
          }}
          className="composer-tool"
        >
          <AtSign aria-hidden="true" />
          <span>Mention</span>
        </button>
        <button
          type="button"
          aria-label="Link a note"
          title="Link a note"
          aria-pressed={picker === "notes"}
          onClick={() => openPicker(picker === "notes" ? null : "notes")}
          className="composer-tool"
        >
          <StickyNote aria-hidden="true" />
          <span>Link a note</span>
        </button>
        <button type="submit" disabled={sending || !draft.text.trim()} className="ink-button ml-auto">
          {sending ? "Sending" : "Send"}
          <SendHorizontal aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>
    </form>
  );
}
