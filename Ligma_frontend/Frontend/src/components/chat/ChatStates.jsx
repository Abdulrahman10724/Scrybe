// What the pad shows when there are no messages to show.
export function MessagesLoading() {
  return (
    <div role="status" className="grid flex-1 content-end gap-6 px-4 py-6 sm:px-6">
      <span className="sr-only">Loading messages</span>
      {[62, 40, 75].map((width) => (
        <div key={width} className="skeleton-pulse flex gap-3">
          <span className="h-9 w-9 shrink-0 rounded-full bg-[color:var(--surface-hover)]" />
          <span className="h-14 rounded-[3px] bg-[color:var(--surface-hover)]" style={{ width: `${width}%` }} />
        </div>
      ))}
    </div>
  );
}

export function ChatNotice({ title, children, action }) {
  return (
    <div className="grid flex-1 place-content-center justify-items-center px-6 py-10 text-center">
      <h2 className="text-[19px] font-semibold">{title}</h2>
      <p className="mt-1.5 max-w-sm text-[15px] text-[color:var(--foreground-muted)]">{children}</p>
      {action && (
        <button type="button" onClick={action.onClick} className="paper-button mt-4">
          {action.label}
        </button>
      )}
    </div>
  );
}
