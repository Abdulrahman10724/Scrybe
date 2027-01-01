export function EmptyPage({ title, children }) {
  return (
    <div className="mx-auto max-w-sm px-6 py-14 text-center">
      <h2 className="text-[19px] font-semibold">{title}</h2>
      <p className="mt-1.5 text-[15px] text-[color:var(--foreground-muted)]">{children}</p>
    </div>
  );
}
