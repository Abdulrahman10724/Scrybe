import { isTransparentFill } from "./ink";

// How a sticky note looks: its tilt, text size and the paper itself.
export const NOTE_PAPERS = ["#FFD84A", "#FDFDFB", "#FF9A83", "#9CCBEA", "#C9E59B"];
export const NOTE_YELLOW = "#FFD84A";
const OLD_DEFAULT_FILL = "#fef3c7"; // notes nobody picked a colour for

export const NOTE_PADDING = 15;
export const NOTE_LINE_HEIGHT = 1.25;

const PLACEHOLDERS = new Set(["New note", "Text block"]);
export const isPlaceholderText = (text) => PLACEHOLDERS.has(String(text ?? "").trim());

export function getPaperFill(fill) {
  // See-through paper would leave dark text on the dark mat.
  if (fill && isTransparentFill(fill)) return "#FDFDFB";
  return !fill || String(fill).toLowerCase() === OLD_DEFAULT_FILL ? NOTE_YELLOW : fill;
}

// A small, fixed tilt per note (-1.8 to 1.8 degrees), the same for everyone.
export function getNoteTilt(id) {
  let hash = 0;
  for (const char of String(id)) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return ((hash % 37) - 18) / 10;
}

// Largest text size that should fit the note; long text gets smaller.
export function fitNoteFontSize(text, width, height) {
  const lines = String(text ?? "").split("\n");
  const innerWidth = Math.max(1, width - NOTE_PADDING * 2);
  const innerHeight = height - NOTE_PADDING * 2;
  const fits = (size) => {
    const perLine = Math.max(1, Math.floor(innerWidth / (size * 0.56)));
    const rows = lines.reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / perLine)), 0);
    return rows * size * NOTE_LINE_HEIGHT <= innerHeight;
  };
  return [18, 16, 14].find(fits) ?? 13;
}

// Draws the shadow, the sheet and its turned-up corner. `lift` (0-1) is how
// far the note is off the mat. No canvas blur: it is slow with many notes.
export function drawNotePaper(context, width, height, fill, lift = 0) {
  const fold = Math.min(24, width * 0.16, height * 0.2);
  const drop = 7 + lift * 14;

  for (const [spread, alpha] of [[5, 0.13], [0, 0.24]]) {
    context.beginPath();
    context.moveTo(5 - spread, height - 24);
    context.lineTo(7 - spread, height + drop + spread);
    context.quadraticCurveTo(width / 2, height + drop * 0.25, width - 7 + spread, height + drop + spread);
    context.lineTo(width - 4 + spread, height - 24);
    context.closePath();
    context.fillStyle = `rgba(0,0,0,${alpha})`;
    context.fill();
  }

  context.beginPath();
  context.moveTo(0, 0);
  context.lineTo(width, 0);
  context.lineTo(width, height - fold);
  context.lineTo(width - fold, height);
  context.lineTo(0, height);
  context.closePath();
  context.fillStyle = fill;
  context.fill();

  const shade = context.createLinearGradient(0, 0, 0, height);
  shade.addColorStop(0, "rgba(90,60,0,0.16)");
  shade.addColorStop(Math.min(0.5, 24 / height), "rgba(90,60,0,0)");
  shade.addColorStop(0.7, "rgba(255,255,255,0)");
  shade.addColorStop(1, "rgba(255,255,255,0.2)");
  context.fillStyle = shade;
  context.fill();

  context.beginPath();
  context.moveTo(width - fold, height);
  context.lineTo(width - fold, height - fold);
  context.lineTo(width, height - fold);
  context.closePath();
  context.fillStyle = fill;
  context.fill();
  const corner = context.createLinearGradient(width - fold, height - fold, width - fold / 2, height - fold / 2);
  corner.addColorStop(0, "rgba(255,255,255,0.6)");
  corner.addColorStop(1, "rgba(90,60,0,0.24)");
  context.fillStyle = corner;
  context.fill();
}
