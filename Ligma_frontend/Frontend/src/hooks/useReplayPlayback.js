import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";

import { pause, selectReplay, stepForward } from "@/replay/replaySlice";

const EVENT_MS = 700; // at normal speed

// Moves the replay one event further while it plays, up to the last one.
export default function useReplayPlayback() {
  const dispatch = useDispatch();
  const { index, isPlaying, speed, status, total } = useSelector(selectReplay);
  const isAtEnd = index >= total - 1;

  useEffect(() => {
    if (!isPlaying || status !== "ready") return undefined;
    if (isAtEnd) {
      dispatch(pause());
      return undefined;
    }
    const timer = setInterval(() => dispatch(stepForward()), EVENT_MS / speed);
    return () => clearInterval(timer);
  }, [dispatch, isAtEnd, isPlaying, speed, status]);
}
