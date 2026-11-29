// Render's free instances sleep when idle and take 30-50s to wake. Pinging
// the API as soon as the landing or auth page opens overlaps that cold start
// with the time the visitor spends reading or typing. Fire-and-forget, once
// per page load.
let warmedUp = false;

export const warmUpBackend = () => {
  if (warmedUp || typeof fetch === "undefined") return;
  warmedUp = true;
  const base = import.meta.env.VITE_API_URL || "/api/v1";
  fetch(`${base}/health`, { method: "GET", credentials: "omit", cache: "no-store" }).catch(() => {
    warmedUp = false; // allow a retry on the next page
  });
};
