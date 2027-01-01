import { useEffect, useRef } from "react";

// Loads the next page when it scrolls into view; the button is for keyboards.
export function LoadOlder({ missing, loading, error, onLoad }) {
  const ref = useRef(null);
  useEffect(() => {
    if (error) return undefined; // the person decides when to try again
    const observer = new IntersectionObserver((seen) => seen.some((entry) => entry.isIntersecting) && onLoad(), { rootMargin: "300px 0px" });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [error, missing, onLoad]);

  return (
    <div ref={ref} className="px-4 py-4 text-center">
      {error && <p role="alert" className="pb-2 text-[14px] text-[color:var(--danger)]">Older changes didn&apos;t load. {error}</p>}
      <button type="button" onClick={onLoad} disabled={loading} className="paper-button">
        {loading ? "Loading" : `Load older changes (${missing} left)`}
      </button>
    </div>
  );
}
