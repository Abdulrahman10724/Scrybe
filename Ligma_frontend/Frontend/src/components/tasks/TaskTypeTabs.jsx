import { useRef } from "react";

import { TASK_TYPES } from "@/lib/tasks/config";

// Picks which kind of item is on the mat. Arrow keys move between tabs.
export function TaskTypeTabs({ value, counts, onChange }) {
  const listRef = useRef(null);

  const handleKeyDown = (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const index = TASK_TYPES.findIndex((type) => type.value === value);
    const next = (index + step + TASK_TYPES.length) % TASK_TYPES.length;
    onChange(TASK_TYPES[next].value);
    listRef.current.children[next].focus();
  };

  return (
    <div ref={listRef} role="tablist" aria-label="Kinds of items" onKeyDown={handleKeyDown} className="tool-tray type-tabs">
      {TASK_TYPES.map(({ value: type, plural }) => (
        <button
          key={type}
          type="button"
          role="tab"
          id={`tab-${type}`}
          aria-selected={type === value}
          aria-controls="task-panel"
          tabIndex={type === value ? 0 : -1}
          onClick={() => onChange(type)}
        >
          {plural}
          <span className="type-count">{counts[type]}</span>
        </button>
      ))}
    </div>
  );
}
