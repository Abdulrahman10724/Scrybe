// Shown while a route's chunk downloads. Same look as the session loading
// screen in ProtectedRoute; `inline` fills a workspace tab instead of the page.
export default function RouteFallback({ inline = false }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`${inline ? "h-full min-h-[50vh]" : "min-h-screen"} grid place-items-center bg-[color:var(--bg-primary)] text-[color:var(--text-secondary)]`}
    >
      Loading...
    </div>
  );
}
