import { useCallback } from "react";
import { useTheme } from "next-themes";

// The default dark inks vanish on the dark canvas. They are shown light there;
// the stored colour stays the same, so light-theme users still see it dark.
const DARK_INKS = new Set(["#000000", "#000", "#1e1e1e", "#18181b"]);
const LIGHT_INK = "#E4E4E7";

export const isTransparentFill = (fill) => !fill || fill === "transparent" || fill === "rgba(0,0,0,0)";

export default function useInkColor() {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  return useCallback(
    (color) => (isDark && DARK_INKS.has(String(color).toLowerCase()) ? LIGHT_INK : color),
    [isDark],
  );
}
