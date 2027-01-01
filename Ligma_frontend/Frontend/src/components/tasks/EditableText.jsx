import { useEffect, useRef, useState } from "react";

import { cn } from "@/lib/utils";

// Text that is edited in place. It saves when you leave it, also when its
// panel closes while you are typing. If saving fails the text stays here.
export function EditableText({ value, onSave, label, placeholder, maxLength, required, readOnly, singleLine, className }) {
  const [draft, setDraft] = useState(null); // null: nothing typed yet
  const latest = useRef({});

  const commit = async () => {
    const { draft: typed, value: saved, onSave: save } = latest.current;
    if (typed === null) return;
    const text = typed.trim();
    latest.current.draft = null;
    if (text === (saved || "").trim() || (required && !text)) {
      setDraft(null);
      return;
    }
    if (!(await save(text))) {
      latest.current.draft ??= typed; // leaving the field again tries once more
      return;
    }
    // Something new may have been typed while this was being saved.
    setDraft((current) => (current === typed ? null : current));
  };

  const commitRef = useRef(commit);
  useEffect(() => {
    latest.current = { draft, value, onSave };
    commitRef.current = commit;
  });
  useEffect(() => () => void commitRef.current(), []);

  return (
    <textarea
      aria-label={label}
      value={draft ?? value ?? ""}
      placeholder={readOnly ? "" : placeholder}
      maxLength={maxLength}
      readOnly={readOnly}
      rows={1}
      onChange={(event) => setDraft(singleLine ? event.target.value.replace(/\n/g, " ") : event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (singleLine && event.key === "Enter") {
          event.preventDefault();
          event.currentTarget.blur();
        }
      }}
      className={cn("editable-text", className)}
    />
  );
}
