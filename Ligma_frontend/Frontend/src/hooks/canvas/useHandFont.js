import { useSyncExternalStore } from "react";

const FALLBACK = '"Segoe Print", cursive';
const LOADED = `"Shantell Sans Variable", ${FALLBACK}`;

let family = FALLBACK;
let started = false;
const listeners = new Set();

function subscribe(listener) {
  listeners.add(listener);
  if (!started && typeof document !== "undefined" && document.fonts) {
    started = true;
    document.fonts.load('500 16px "Shantell Sans Variable"').then(() => {
      family = LOADED;
      listeners.forEach((notify) => notify());
    }, () => {});
  }
  return () => listeners.delete(listener);
}

// Font for text drawn by Konva. Canvas text is measured once, so the family
// name changes when the web font arrives and every text is measured again.
export default function useHandFont() {
  return useSyncExternalStore(subscribe, () => family, () => family);
}
