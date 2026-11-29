import { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";

// "Should this landing section animate right now?" = it is on screen and the
// tab is visible. Timers and loops check this so nothing runs off-screen or
// in a background tab.

const subscribeVisibility = (callback) => {
  document.addEventListener("visibilitychange", callback);
  return () => document.removeEventListener("visibilitychange", callback);
};

export const usePageVisible = () =>
  useSyncExternalStore(
    subscribeVisibility,
    () => document.visibilityState === "visible",
    () => true,
  );

// Provided by DeferredSection for the section it wraps.
export const SectionActiveContext = createContext(true);
export const useSectionActive = () => useContext(SectionActiveContext);

// For elements outside a DeferredSection (the hero): on screen + tab visible.
export const useElementActive = (ref, rootMargin = "0px") => {
  const [onScreen, setOnScreen] = useState(true);
  const pageVisible = usePageVisible();
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === "undefined") return undefined;
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), { rootMargin });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, rootMargin]);
  return onScreen && pageVisible;
};
