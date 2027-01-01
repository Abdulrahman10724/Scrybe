// Handwriting gets smaller once the words no longer fit on one line.
export function fitHand(text, size, fits) {
  const scale = Math.min(1, fits / Math.max(1, text.length));
  return Math.round(Math.max(size * 0.42, size * scale));
}
