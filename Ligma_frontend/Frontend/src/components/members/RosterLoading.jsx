export function RosterLoading() {
  return (
    <div role="status" className="paper-sheet py-2">
      <span className="sr-only">Loading members</span>
      {[0, 1, 2].map((row) => (
        <div key={row} className="roster-row skeleton-pulse">
          <span className="h-11 w-11 rounded-full bg-[color:var(--surface-hover)]" />
          <span className="h-5 w-40 rounded-[3px] bg-[color:var(--surface-hover)]" />
        </div>
      ))}
    </div>
  );
}
