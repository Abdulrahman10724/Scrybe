import { useEffect, useRef } from "react";

// People or notes to put into a message. The composer keeps the focus and
// moves the highlight, so this is only what it looks like.
export function SuggestionList({ id, label, items, activeIndex, emptyText, onPick, onHover, children }) {
  const activeRef = useRef(null);
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  return (
    <div className="paper-sheet absolute bottom-full left-3 right-3 z-20 mb-2 max-w-md border border-[color:var(--border)] p-1.5 sm:left-5">
      {children}
      <ul id={id} role="listbox" aria-label={label} className="max-h-60 overflow-y-auto">
        {items.map((item, index) => (
          <li
            key={item.id}
            ref={index === activeIndex ? activeRef : undefined}
            id={`${id}-${index}`}
            role="option"
            aria-selected={index === activeIndex}
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => onPick(item)}
            onPointerMove={() => index !== activeIndex && onHover(index)}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-[3px] px-2.5 py-1.5 aria-selected:bg-[color:var(--surface-hover)]"
          >
            {item.icon}
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-medium">{item.label}</span>
              {item.hint && <span className="block truncate text-[14px] text-[color:var(--foreground-muted)]">{item.hint}</span>}
            </span>
          </li>
        ))}
      </ul>
      {items.length === 0 && <p role="status" className="px-3 py-4 text-[15px] text-[color:var(--foreground-muted)]">{emptyText}</p>}
    </div>
  );
}
