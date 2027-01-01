// The cutting mat under every note. Kept in JS because Konva cannot read CSS
// variables; the values match --mat / --mat-deep in index.css.
export const MAT_COLORS = {
  light: { base: "#0E4F45", fine: "rgba(203,232,220,0.09)", bold: "rgba(203,232,220,0.24)", print: "rgba(203,232,220,0.7)" },
  dark: { base: "#202628", fine: "rgba(198,209,210,0.065)", bold: "rgba(198,209,210,0.17)", print: "rgba(198,209,210,0.6)" },
};

export const MAT_STEP = 24;
export const MAT_MAJOR = 5; // a bold line every 5 steps

export const SELECTION_COLOR = "#8FD0FF";

// Grid steps to draw at this zoom; lines closer than ~12px turn into noise.
export function getGridSteps(scale) {
  const major = MAT_STEP * MAT_MAJOR;
  return {
    fine: MAT_STEP * scale >= 12 ? MAT_STEP : null,
    bold: major * scale >= 12 ? major : major * MAT_MAJOR,
  };
}
