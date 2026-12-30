import { Suspense, useEffect, useRef, useState } from "react";

import { SectionActiveContext, usePageVisible } from "./section-activity";

// Below-the-fold landing section:
// - its code is a lazy chunk and it only mounts when scrolled near
//   (600px ahead), behind a placeholder of the estimated height;
// - content-visibility: auto lets the browser skip layout/paint while it is
//   off-screen;
// - children read useSectionActive() to pause timers off-screen or in a
//   hidden tab.
// `id` sits on the wrapper so nav links work before the section has mounted.
export default function DeferredSection({ children, id, estimatedHeight = 700 }) {
  const ref = useRef(null);
  // Without IntersectionObserver (very old browsers) just render eagerly.
  const noObserver = typeof IntersectionObserver === "undefined";
  const [mounted, setMounted] = useState(noObserver);
  const [onScreen, setOnScreen] = useState(noObserver);
  const pageVisible = usePageVisible();

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined") return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setOnScreen(entry.isIntersecting);
        if (entry.isIntersecting) setMounted(true);
      },
      { rootMargin: "600px 0px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <SectionActiveContext.Provider value={onScreen && pageVisible}>
      <div
        ref={ref}
        id={id}
        style={{
          minHeight: mounted ? undefined : estimatedHeight,
          contentVisibility: "auto",
          containIntrinsicSize: `auto ${estimatedHeight}px`,
        }}
      >
        {mounted ? <Suspense fallback={<div style={{ minHeight: estimatedHeight }} />}>{children}</Suspense> : null}
      </div>
    </SectionActiveContext.Provider>
  );
}
