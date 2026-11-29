import { useEffect, useState } from "react";

// True once `busy` has been true for `afterMs` (e.g. an auth request hitting
// a sleeping server). Resets when `busy` goes false.
export const useSlowFlag = (busy, afterMs = 3000) => {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!busy) return undefined;
    const timer = setTimeout(() => setSlow(true), afterMs);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [busy, afterMs]);
  return busy && slow;
};

export default useSlowFlag;
