// The landing page is one big mat. Scrolling moves a camera over it: it rests
// on a scene for `hold`, then travels to the next one. Positions are in
// screens (1 = one viewport width or height), lengths in viewport heights.
export const SCENES = [
  { id: "write", x: 0, y: 0, hold: 0.25 },
  { id: "how-it-works", x: 1.12, y: 0, hold: 0.7 },
  { id: "features", x: 2.24, y: 0, hold: 0.7 },
  { id: "rights", x: 2.24, y: 1.12, hold: 0.6 },
  { id: "time-travel", x: 1.12, y: 1.12, hold: 1.1 },
  { id: "overview", x: 1.12, y: 0.56, hold: 0.5, isOverview: true },
  { id: "start", x: 0, y: 1.12, hold: 1 },
];
export const STATIONS = SCENES.filter((scene) => !scene.isOverview);
export const TRAVEL = 0.9;

// The mat reaches a little past the outer scenes.
export const MAT_MARGIN = 0.12;
export const MAT_SIZE = { width: 3.24 + MAT_MARGIN * 2, height: 2.12 + MAT_MARGIN * 2 };
const OVERVIEW_FILL = { width: 0.94, height: 0.7 };
const OVERVIEW_TOP = 0.46; // where the middle of the mat sits on the screen

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const smooth = (t) => t * t * (3 - 2 * t);
const mix = (from, to, t) => from + (to - from) * t;

// Start of each scene's rest, in viewport heights.
export const HOLD_STARTS = SCENES.reduce((starts, scene, i) => {
  starts.push(i === 0 ? 0 : starts[i - 1] + SCENES[i - 1].hold + TRAVEL);
  return starts;
}, []);
export const JOURNEY_LENGTH = HOLD_STARTS.at(-1) + SCENES.at(-1).hold;

// Where on the way `distance` is: resting on a scene, or between two.
export function locate(distance) {
  const at = clamp(distance, 0, JOURNEY_LENGTH);
  let index = 0;
  while (index < SCENES.length - 1 && at >= HOLD_STARTS[index + 1]) index += 1;
  const { hold } = SCENES[index];
  const since = at - HOLD_STARTS[index];
  if (since <= hold || index === SCENES.length - 1) {
    return { index, next: null, rest: clamp(since / hold), travel: 0 };
  }
  return { index, next: index + 1, rest: 1, travel: clamp((since - hold) / TRAVEL) };
}

const overviewScale = Math.min(OVERVIEW_FILL.width / MAT_SIZE.width, OVERVIEW_FILL.height / MAT_SIZE.height);
const getPose = (scene) =>
  scene.isOverview ? { x: scene.x, y: scene.y, scale: overviewScale, top: OVERVIEW_TOP } : { x: scene.x, y: scene.y, scale: 1, top: 0.5 };

// The camera: which point of the mat is in the middle, and how close it is.
// Between two scenes it lifts off the mat a little.
export function getCamera({ index, next, travel }) {
  const from = getPose(SCENES[index]);
  if (next === null) return from;
  const to = getPose(SCENES[next]);
  const t = smooth(travel);
  const lift = from.scale === to.scale ? 1 - 0.16 * Math.sin(Math.PI * t) : 1;
  return {
    x: mix(from.x, to.x, t),
    y: mix(from.y, to.y, t),
    scale: Math.exp(mix(Math.log(from.scale), Math.log(to.scale), t)) * lift,
    top: mix(from.top, to.top, t),
  };
}

// CSS transform for the mat, whose own corner is at scene (0, 0).
export function toTransform({ x, y, scale, top }, { width, height }) {
  const left = width / 2 - (x + 0.5) * width * scale;
  const up = height * top - (y + 0.5) * height * scale;
  return `translate3d(${left.toFixed(1)}px, ${up.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
}

// The travelling note flies in an arc from one scene's place to the next.
export function getFlight(from, to, travel) {
  const t = smooth(clamp((travel - 0.08) / 0.84));
  const arc = Math.sin(Math.PI * t);
  return {
    x: mix(from.x, to.x, t),
    y: mix(from.y, to.y, t) - arc * 60,
    scale: mix(from.scale, to.scale, t) * (1 + arc * 0.12),
    rotate: mix(from.rotate, to.rotate, t) + arc * 7,
  };
}
