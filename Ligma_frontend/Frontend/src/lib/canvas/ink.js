// Ink colours on the mat. The mat is dark in both themes, so dark strokes are
// shown lighter; the stored colour is never changed.
const MAT_LUMINANCE = 0.063; // #0E4F45, the lighter of the two mats
const MIN_CONTRAST = 4;

export const isTransparentFill = (fill) =>
  !fill || fill === "transparent" || fill === "rgba(0,0,0,0)";

export function parseHex(color) {
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(color).trim());
  if (!match) return null;
  const hex = match[1].length === 3 ? match[1].replace(/./g, "$&$&") : match[1];
  return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

export function luminance(rgb) {
  const [r, g, b] = rgb.map((value) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const cache = new Map();

export function inkOnMat(color) {
  const rgb = parseHex(color);
  if (!rgb) return color;
  if (cache.has(color)) return cache.get(color);

  let result = color;
  // Greys go straight to white ink; colours keep their hue and get lighter.
  const isGrey = Math.max(...rgb) - Math.min(...rgb) < 16;
  for (let mix = 0; mix <= 1; mix += 0.05) {
    const amount = isGrey && mix > 0 ? 0.95 : mix;
    const next = rgb.map((c) => Math.round(c + (255 - c) * amount));
    if ((luminance(next) + 0.05) / (MAT_LUMINANCE + 0.05) >= MIN_CONTRAST) {
      if (mix > 0) result = `#${next.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
      break;
    }
  }
  cache.set(color, result);
  return result;
}
