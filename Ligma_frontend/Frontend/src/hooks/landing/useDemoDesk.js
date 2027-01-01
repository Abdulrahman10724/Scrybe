import { useCallback, useEffect, useMemo, useReducer } from "react";

import { createDesk, deskReducer, MY_NOTE_ID } from "@/lib/landing/desk";

const SEED_EVENTS = createDesk(0).events.length;

// The mat a visitor plays on. Every action carries its time, so the history
// further down the page shows what really happened here.
export function useDemoDesk(layout) {
  const [desk, dispatch] = useReducer(deskReducer, layout, (first) => createDesk(Date.now(), first));
  const act = useCallback((action) => dispatch({ ...action, at: Date.now() }), []);

  // Turning a phone or resizing the window only lays the desk out again while
  // nobody has touched it.
  const isUntouched = desk.events.length === SEED_EVENTS;
  useEffect(() => {
    if (isUntouched) act({ type: "reset", layout });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the layout changes
  }, [layout]);

  const mine = useMemo(() => desk.items.find(({ id }) => id === MY_NOTE_ID), [desk.items]);
  const writeMine = useCallback((text) => act({ type: "write", id: MY_NOTE_ID, text }), [act]);
  return { desk, mine, act, writeMine };
}
