import { useLayoutEffect, useMemo, useRef } from "react";

// Returns an object with one stable function per name that always calls the
// latest handler passed in. Memoised children can then receive handlers
// without re-rendering when a handler's closure changes.
export const useStableHandlers = (handlers, names) => {
  const latest = useRef(handlers);
  useLayoutEffect(() => {
    latest.current = handlers;
  });
  const key = names.join(",");
  return useMemo(
    () =>
      Object.fromEntries(
        key.split(",").map((name) => [name, (...args) => latest.current[name]?.(...args)]),
      ),
    [key],
  );
};

export default useStableHandlers;
