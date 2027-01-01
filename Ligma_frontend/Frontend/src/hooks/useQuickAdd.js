import { useState } from "react";

// State for a one-line "add" box. It empties itself once the item is saved; a
// refused item keeps its text.
export default function useQuickAdd(onAdd) {
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    const saved = await onAdd(title.trim());
    setSaving(false);
    if (saved) setTitle("");
  };

  return { title, setTitle, saving, submit };
}
