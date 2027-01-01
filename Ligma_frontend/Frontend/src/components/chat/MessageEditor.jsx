import { useState } from "react";

import { contentToDraft, draftToContent, MESSAGE_MAX_LENGTH } from "@/lib/workspace-chat.utils";

// Rewrites a sent message on its own note. A refused save keeps the text.
export function MessageEditor({ content, onSave, onCancel }) {
  const [draft, setDraft] = useState(() => contentToDraft(content));
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const next = draftToContent(draft.text, draft.links).trim();
    if (!next || saving) return;
    if (next === content) return onCancel();
    setSaving(true);
    const saved = await onSave(next);
    if (saved) onCancel();
    else setSaving(false);
  };

  const handleKeyDown = (event) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      onCancel();
    }
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (!event.nativeEvent.isComposing) save();
    }
  };

  return (
    <div className="w-[min(30rem,62vw)] max-w-full">
      <textarea
        autoFocus
        aria-label="Edit message"
        maxLength={MESSAGE_MAX_LENGTH}
        value={draft.text}
        onChange={(event) => setDraft((current) => ({ ...current, text: event.target.value }))}
        onKeyDown={handleKeyDown}
        className="field-sizing-content block max-h-60 w-full resize-none border-b-2 border-[#14211E] bg-transparent pb-1 text-[16px] leading-relaxed outline-none"
      />
      <div className="mt-2 flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="note-button is-quiet">Cancel</button>
        <button type="button" onClick={save} disabled={!draft.text.trim() || saving} className="note-button">
          {saving ? "Saving" : "Save"}
        </button>
      </div>
    </div>
  );
}
