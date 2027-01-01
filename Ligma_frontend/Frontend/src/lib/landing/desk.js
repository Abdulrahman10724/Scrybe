// What lies on the landing page's mat, and everything that happened to it.
// It lives in the browser only: nothing here is sent or saved.
export const NOTE_SIZE = { width: 208, height: 168 };
export const MAX_ITEMS = 24;
export const MAX_NOTE_LENGTH = 120;
export const SAMPLE_TEXT = "Send the launch email by Friday";
export const MY_NOTE_ID = "mine";

// The pen colour of each person on the page.
export const INKS = { Ayesha: "#FF9A83", Bilal: "#9CCBEA", You: "#FFD84A" };

const MINUTE = 60_000;
const YOU = "You";

// Places are fractions of the mat, so they survive a resize; sizes are pixels.
const LAYOUTS = {
  wide: { mine: [0.655, 0.44], ayesha: [0.87, 0.27], bilal: [0.88, 0.66], ring: [0.88, 0.66], arrow: [0.765, 0.62] },
  narrow: { mine: [0.34, 0.62], ayesha: [0.3, 0.2], bilal: [0.76, 0.3], ring: [0.76, 0.3], arrow: [0.55, 0.47] },
};

export function createDesk(now, layout = "wide") {
  const at = LAYOUTS[layout];
  const place = ([fx, fy]) => ({ fx, fy });
  const narrow = layout === "narrow";
  const note = narrow ? { width: 150, height: 124 } : { width: 176, height: 144 };

  const ayesha = { id: "ayesha", kind: "note", ...place(at.ayesha), ...note, fill: "#FF9A83", tilt: 2, text: "Ship the new checkout", by: "Ayesha" };
  const bilal = { id: "bilal", kind: "note", ...place(at.bilal), ...note, fill: "#9CCBEA", tilt: -2, text: "Which payment provider?", by: "Bilal" };
  const ring = { id: "ring", kind: "circle", ...place(at.ring), dx: note.width * 1.34, dy: note.height * 1.36, by: "Ayesha" };
  const arrow = { id: "arrow", kind: "arrow", ...place(at.arrow), dx: narrow ? 44 : 64, dy: narrow ? -44 : -18, by: "Ayesha" };
  const mine = { id: MY_NOTE_ID, kind: "note", ...place(at.mine), width: narrow ? 176 : NOTE_SIZE.width, height: narrow ? 142 : NOTE_SIZE.height, fill: "#FFD84A", tilt: -1.5, text: "", by: YOU };

  const steps = [
    ["Ayesha", "wrote a note", [ayesha], ayesha],
    ["Bilal", "wrote a note", [ayesha, bilal], bilal],
    ["Ayesha", "drew a circle", [ayesha, bilal, ring]],
    ["Ayesha", "drew an arrow", [ayesha, bilal, ring, arrow]],
  ];
  return {
    items: [...steps.at(-1)[2], mine],
    events: steps.map(([who, what, items, item], i) => ({
      id: `seed-${i}`, who, what, at: now - (steps.length - i) * 2 * MINUTE, items, itemId: item?.id, type: item ? "NODE_CREATED" : "SHAPE",
    })),
    isLocked: false,
    nextId: 1,
  };
}

// Adds a line to the history. Typing in the same note stays one line.
function record(desk, at, event) {
  const last = desk.events.at(-1);
  const isSame = last?.who === YOU && last.what === event.what && last.itemId === event.itemId && event.itemId !== undefined;
  const entry = { id: isSame ? last.id : `event-${desk.events.length}`, who: YOU, at, items: desk.items, ...event };
  return { ...desk, events: isSame ? [...desk.events.slice(0, -1), entry] : [...desk.events, entry] };
}

const patchItem = (items, id, patch) => items.map((item) => (item.id === id ? { ...item, ...patch } : item));
const SHAPE_NAMES = { circle: "drew a circle", rectangle: "drew a rectangle", arrow: "drew an arrow" };

export function deskReducer(desk, action) {
  const { type, at } = action;
  switch (type) {
    case "write": {
      const text = action.text.slice(0, MAX_NOTE_LENGTH);
      const items = patchItem(desk.items, action.id, { text });
      const wasWritten = desk.events.some((event) => event.itemId === action.id && event.type === "NODE_CREATED");
      const isFirst = !wasWritten || desk.events.at(-1).type === "NODE_CREATED";
      return record({ ...desk, items }, at, {
        itemId: action.id,
        what: isFirst ? "wrote a note" : "changed a note",
        type: isFirst ? "NODE_CREATED" : "NODE_UPDATED",
      });
    }
    case "move": {
      const items = patchItem(desk.items, action.id, { fx: action.fx, fy: action.fy });
      return record({ ...desk, items }, at, { itemId: action.id, what: "moved something", type: "MOVED" });
    }
    case "add": {
      if (desk.items.length >= MAX_ITEMS) return desk;
      const item = { ...action.item, id: `new-${desk.nextId}`, by: YOU };
      const next = { ...desk, items: [...desk.items, item], nextId: desk.nextId + 1 };
      // An empty note is not worth a line until something is written on it.
      return item.kind === "note" ? next : record(next, at, { itemId: item.id, what: SHAPE_NAMES[item.kind], type: "SHAPE" });
    }
    case "use-sample": {
      const mine = desk.items.find((item) => item.id === MY_NOTE_ID);
      if (!mine || mine.text.trim()) return desk;
      return deskReducer(desk, { type: "write", id: MY_NOTE_ID, text: SAMPLE_TEXT, at });
    }
    case "lock":
      return record({ ...desk, isLocked: action.isLocked }, at, { what: action.isLocked ? "locked a note" : "unlocked a note", type: "LOCK" });
    case "reset":
      return createDesk(at, action.layout);
    default:
      return desk;
  }
}

// Same rule as in the app: a lead can always edit, a lock stops everybody else.
export const canEditAs = (role, isLocked) => role === "Lead" || (role === "Contributor" && !isLocked);

// The events in the shape the app's own tape measure reads.
export const toTapeEntries = (events) =>
  events.map((event, index) => {
    const item = event.items.find(({ id }) => id === event.itemId);
    return {
      index,
      quote: item?.kind === "note" ? item.text : "",
      event: { id: event.id, eventType: event.type, payload: { nextData: { fill: item?.fill } } },
    };
  });

const GRID_MIN = 24;
// A shape from where the pointer went down to where it is now.
export function toShape(kind, start, end, size) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  if (kind === "arrow") {
    if (Math.hypot(dx, dy) < GRID_MIN) return null;
  } else if (Math.abs(dx) < GRID_MIN || Math.abs(dy) < GRID_MIN) return null;
  return {
    kind,
    fx: (start.x + dx / 2) / size.width,
    fy: (start.y + dy / 2) / size.height,
    dx: kind === "arrow" ? dx : Math.abs(dx),
    dy: kind === "arrow" ? dy : Math.abs(dy),
  };
}
