function getLabel(names) {
  if (names.length === 1) return `${names[0]} is writing`;
  if (names.length === 2) return `${names[0]} and ${names[1]} are writing`;
  return `${names[0]}, ${names[1]} and ${names.length - 2} more are writing`;
}

// Always takes up its line, so the messages don't jump when someone starts.
export function TypingIndicator({ users }) {
  const names = users.map((user) => user.name || "Someone");
  return (
    <p role="status" className="h-7 truncate px-4 text-[14px] text-[color:var(--foreground-muted)] sm:px-6">
      {names.length > 0 && (
        <>
          {getLabel(names)}
          <span aria-hidden="true" className="writing-dots"><i>.</i><i>.</i><i>.</i></span>
        </>
      )}
    </p>
  );
}
