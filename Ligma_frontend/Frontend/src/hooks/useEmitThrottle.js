import { useEffect, useMemo } from "react";
import { createEmitThrottle } from "../lib/realtime/emit-throttle";
import { useStableHandlers } from "./useStableHandlers";

// A per-key ~30 Hz throttle for one socket event (see createEmitThrottle).
// `emit` may change identity every render; sends always use the latest one.
export const useEmitThrottle = (emit, event, interval = 33) => {
  const { emit: latestEmit } = useStableHandlers({ emit }, ["emit"]);
  const throttle = useMemo(
    () => createEmitThrottle((payload) => latestEmit(event, payload), { interval }),
    [latestEmit, event, interval],
  );
  useEffect(() => () => throttle.cancel(), [throttle]);
  return throttle;
};

export default useEmitThrottle;
