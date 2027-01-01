import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { useMotionValue, useMotionValueEvent, useScroll, useSpring } from "motion/react";

import { getCamera, getFlight, HOLD_STARTS, JOURNEY_LENGTH, locate, SCENES, toTransform } from "@/lib/landing/camera";
import { NOTE_SIZE } from "@/lib/landing/desk";

const SPRING = { stiffness: 170, damping: 32, mass: 0.5 };
const START = { index: 0, next: null };
const HISTORY = SCENES.findIndex(({ id }) => id === "time-travel");

// On the overview the note is still lying where the history scene left it.
const getNoteScene = (index) => (SCENES[index].isOverview ? HISTORY : index);

// A note's place on the whole mat. Offsets ignore the camera's transform.
function measureSlot(station, sceneIndex, size) {
  const slot = station?.querySelector("[data-note-slot]");
  if (!slot) return null;
  let x = slot.offsetWidth / 2;
  let y = slot.offsetHeight / 2;
  for (let node = slot; node && node !== station; node = node.offsetParent) {
    x += node.offsetLeft;
    y += node.offsetTop;
  }
  const { x: sceneX, y: sceneY } = SCENES[sceneIndex];
  return {
    x: sceneX * size.width + x,
    y: sceneY * size.height + y,
    scale: slot.offsetWidth / NOTE_SIZE.width,
    rotate: Number(slot.dataset.tilt || 0),
  };
}

// Ties the camera and the travelling note to the page's own scrolling.
export function useJourney() {
  const trackRef = useRef(null);
  const screenRef = useRef(null);
  const stations = useRef({});
  const slots = useRef({});
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [place, setPlace] = useState(START);
  const placeRef = useRef(START);

  useLayoutEffect(() => {
    const screen = screenRef.current;
    const measure = () => setSize({ width: screen.clientWidth, height: screen.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(screen);
    return () => observer.disconnect();
  }, []);

  const { scrollYProgress } = useScroll({ target: trackRef, offset: ["start start", "end end"] });
  const progress = useSpring(scrollYProgress, SPRING);
  const transform = useMotionValue("none");
  const flight = useMotionValue("none");
  const rest = useMotionValue(0);
  const finish = useMotionValue(0);

  const measureAll = useCallback(() => {
    SCENES.forEach((scene, i) => {
      if (!scene.isOverview) slots.current[i] = measureSlot(stations.current[scene.id], i, size);
    });
  }, [size]);

  // One pass per frame: where the camera is, how the note flies, what to show.
  const moveTo = useCallback((value) => {
    const spot = locate(value * JOURNEY_LENGTH);
    const { index, next, travel } = spot;
    const last = placeRef.current;
    const isNewPlace = index !== last.index || next !== last.next;
    if (isNewPlace && next !== null) measureAll();

    transform.set(toTransform(getCamera(spot), size));
    const from = slots.current[getNoteScene(index)];
    const to = slots.current[getNoteScene(next ?? index)];
    if (next !== null && from && to) {
      const { x, y, scale, rotate } = getFlight(from, to, travel);
      flight.set(`translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) rotate(${rotate}deg) scale(${scale})`);
    }
    if (isNewPlace) {
      placeRef.current = { index, next };
      setPlace(placeRef.current);
    }
    rest.set(spot.rest);
    finish.set(index === SCENES.length - 1 ? spot.rest : 0);
  }, [finish, flight, measureAll, rest, size, transform]);

  useMotionValueEvent(progress, "change", moveTo);
  useLayoutEffect(() => {
    measureAll();
    moveTo(progress.get());
  }, [measureAll, moveTo, progress]);

  const registerStation = useCallback((id, node) => { stations.current[id] = node; }, []);

  // Where to scroll to see a scene. `depth` is how far into its rest.
  const scrollToScene = useCallback((id, depth = 0.1, behavior = "auto") => {
    const index = SCENES.findIndex((scene) => scene.id === id);
    const top = trackRef.current.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + (HOLD_STARTS[index] + SCENES[index].hold * depth) * size.height, behavior });
  }, [size.height]);

  const from = getNoteScene(place.index);
  const isFlying = place.next !== null && getNoteScene(place.next) !== from;
  return {
    trackRef, screenRef, registerStation, size, place, rest, finish, transform, flight, isFlying,
    noteAt: isFlying ? null : SCENES[from].id,
    scrollToScene,
  };
}
