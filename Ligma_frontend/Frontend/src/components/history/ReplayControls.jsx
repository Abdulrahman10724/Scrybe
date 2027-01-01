import { useDispatch, useSelector } from "react-redux";
import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight } from "lucide-react";

import {
  pause, seekToEnd, seekToStart, selectReplay, setSpeed, stepBackward, stepForward,
} from "@/replay/replaySlice";

const SPEEDS = [0.5, 1, 2, 4];

export function ReplayControls() {
  const dispatch = useDispatch();
  const { index, speed, total } = useSelector(selectReplay);
  const isAtStart = index < 0;
  const isAtEnd = index >= total - 1;
  const step = (action) => () => {
    dispatch(pause());
    dispatch(action());
  };

  const buttons = [
    { label: "Go to the start", icon: ChevronFirst, run: step(seekToStart), disabled: isAtStart },
    { label: "One change back", icon: ChevronLeft, run: step(stepBackward), disabled: isAtStart },
    { label: "One change forward", icon: ChevronRight, run: step(stepForward), disabled: isAtEnd },
    { label: "Go to now", icon: ChevronLast, run: step(seekToEnd), disabled: isAtEnd },
  ];

  return (
    <div className="flex flex-wrap items-center gap-x-1 sm:gap-x-3">
      <div className="flex">
        {buttons.map(({ label, icon: Icon, run, disabled }) => (
          <button key={label} type="button" onClick={run} disabled={disabled} aria-label={label} title={label} className="tray-button justify-center !px-0 w-11">
            <Icon aria-hidden="true" className="h-5 w-5" />
          </button>
        ))}
      </div>
      <div role="group" aria-label="Speed" className="flex">
        {SPEEDS.map((value) => (
          <button key={value} type="button" aria-pressed={speed === value} onClick={() => dispatch(setSpeed(value))} className="speed-button">
            {value}×
          </button>
        ))}
      </div>
    </div>
  );
}
