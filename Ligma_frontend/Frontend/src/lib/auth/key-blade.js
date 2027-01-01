// As many cuts as a password needs characters (see the password rules).
export const KEY_CUTS = 8;

const DEPTHS = [13, 24, 10, 28, 17, 26, 12, 20]; // fixed: says nothing about the password
const START = 176;
const STEP = 40;
const TOP = 68;
const BOTTOM = 124;

// The outline of the blade; its lower edge is drawn from the tip to the head.
export function getKeyBlade(count) {
  let edge = "";
  for (let i = Math.min(count, KEY_CUTS) - 1; i >= 0; i -= 1) {
    const x = START + i * STEP;
    edge += `H${x + 32}L${x + 21} ${BOTTOM - DEPTHS[i]}H${x + 11}L${x} ${BOTTOM}`;
  }
  return `M140 ${TOP}H522L544 ${(TOP + BOTTOM) / 2}L522 ${BOTTOM}${edge}H140Z`;
}
