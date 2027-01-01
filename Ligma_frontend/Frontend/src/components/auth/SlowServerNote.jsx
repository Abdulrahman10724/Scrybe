// The server sleeps when nobody uses it; the first request wakes it up.
export function SlowServerNote() {
  return (
    <p role="status" className="mt-4 text-[15px] text-[color:var(--foreground-secondary)]">
      Waking up the server… the first request after a quiet period can take up to a minute.
    </p>
  );
}
