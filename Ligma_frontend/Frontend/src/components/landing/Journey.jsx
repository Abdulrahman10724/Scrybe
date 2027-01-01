import { useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";

import { useDemoDesk } from "@/hooks/landing/useDemoDesk";
import { useJourney } from "@/hooks/landing/useJourney";
import { HOLD_STARTS, JOURNEY_LENGTH, MAT_MARGIN, MAT_SIZE, SCENES, STATIONS } from "@/lib/landing/camera";
import { NOTE_SIZE, SAMPLE_TEXT } from "@/lib/landing/desk";
import { DeskPaper } from "./DeskPaper";
import { MatPrint } from "./MatPrint";
import { HistoryStation } from "./stations/HistoryStation";
import { RightsStation } from "./stations/RightsStation";
import { SortStation } from "./stations/SortStation";
import { StartStation } from "./stations/StartStation";
import { TeamStation } from "./stations/TeamStation";
import { WriteStation } from "./stations/WriteStation";

const STACK_WIDTH = 760; // as in landing.css

// With `hasCamera` the scenes lie on one big mat and scrolling flies over it.
// Without (phones, less motion) the same scenes simply follow each other.
export function Journey({ hasCamera, onScene }) {
  const { desk, mine, act, writeMine } = useDemoDesk(hasCamera ? "wide" : "narrow");
  const { trackRef, screenRef, registerStation, size, place, rest, finish, transform, flight, isFlying, noteAt, scrollToScene } = useJourney();
  const [sceneSize, setSceneSize] = useState({ width: 0, height: 0 });

  const scene = SCENES[place.next ?? place.index].id;
  useEffect(() => { onScene(hasCamera ? scene : null); }, [hasCamera, onScene, scene]);

  // Nothing written? Then an example takes the trip.
  const hasLeft = place.index > 0 || place.next !== null;
  const text = mine.text.trim() ? mine.text : SAMPLE_TEXT;
  useEffect(() => {
    if (hasCamera && hasLeft) act({ type: "use-sample" });
  }, [act, hasCamera, hasLeft]);

  // A link such as /#time-travel, opened directly.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (size.height && SCENES.some((entry) => entry.id === id)) document.getElementById(id)?.scrollIntoView();
  }, [size.height]);

  // Tabbing into a scene brings the camera there, after the browser has done its own scrolling.
  const handleFocus = useCallback((id) => {
    if (hasCamera && SCENES[place.index].id !== id) setTimeout(() => scrollToScene(id, id === "start" ? 1 : 0.06));
  }, [hasCamera, place.index, scrollToScene]);

  const boardWidth = hasCamera ? Math.min(size.width * 0.57, (size.height - 290) * (size.width / Math.max(1, size.height))) : Math.max(0, Math.min(STACK_WIDTH, size.width) - 40);
  const isAt = (id) => !hasCamera || (place.next === null && SCENES[place.index].id === id);
  const shared = { mine, text, writeMine };
  const content = {
    write: <WriteStation desk={desk} act={act} canDragWords={hasCamera} layout={hasCamera ? "wide" : "narrow"} onSceneSize={setSceneSize} />,
    "how-it-works": <SortStation {...shared} />,
    features: <TeamStation {...shared} isActive={isAt("features")} />,
    rights: <RightsStation {...shared} isLocked={desk.isLocked} act={act} />,
    "time-travel": <HistoryStation events={desk.events} sceneSize={sceneSize} boardWidth={boardWidth} rest={rest} isActive={hasCamera && isAt("time-travel")} noteText={text} />,
    start: <StartStation {...shared} progress={finish} hasSheet={hasCamera} />,
  };

  const sections = STATIONS.map(({ id, x, y }) => (
    <section
      key={id}
      id={hasCamera ? undefined : id}
      ref={(node) => registerStation(id, node)}
      className={`station is-${id}`}
      data-note-here={!hasCamera || noteAt === id || undefined}
      style={hasCamera ? { left: x * size.width, top: y * size.height, width: size.width, height: size.height } : undefined}
      onFocusCapture={() => handleFocus(id)}
    >
      {content[id]}
    </section>
  ));

  if (!hasCamera) {
    return <div ref={trackRef} className="journey mat-floor"><div ref={screenRef}>{sections}</div></div>;
  }

  const mat = { width: MAT_SIZE.width * size.width, height: MAT_SIZE.height * size.height };
  return (
    <div ref={trackRef} className="journey has-camera" style={{ height: `${(JOURNEY_LENGTH + 1) * 100}svh` }}>
      {SCENES.map(({ id, hold }, i) => (
        <span key={id} id={id} className="scene-anchor" style={{ top: `${(HOLD_STARTS[i] + hold * (id === "start" ? 1 : 0.08)) * 100}svh` }} />
      ))}
      <div ref={screenRef} className="journey-screen">
        <motion.div className="journey-mat" style={{ transform }}>
          <div className="big-mat mat-floor" style={{ ...mat, left: -MAT_MARGIN * size.width, top: -MAT_MARGIN * size.height }}>
            {size.width > 0 && <MatPrint {...mat} />}
          </div>
          {sections}
          <motion.div className="travelling-note" style={{ transform: flight }} aria-hidden="true" data-flying={isFlying || undefined}>
            <DeskPaper item={{ ...mine, ...NOTE_SIZE, text, tilt: 0 }} />
          </motion.div>
        </motion.div>
        <div className="overview-words" data-shown={scene === "overview" || undefined}>
          <h2>All of that was one workspace</h2>
          <p className="lead">And the real one has no edges.</p>
        </div>
      </div>
    </div>
  );
}
