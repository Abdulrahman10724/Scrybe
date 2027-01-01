import { describe, expect, it } from "vitest";

import { fitHand } from "../fit-hand";
import { KEY_CUTS, getKeyBlade } from "../key-blade";

const countCuts = (path) => path.split("H").length - 3; // outline without cuts has two H

describe("getKeyBlade", () => {
  it("has one cut per character and never more than the key can hold", () => {
    expect(countCuts(getKeyBlade(0))).toBe(0);
    expect(countCuts(getKeyBlade(3))).toBe(6);
    expect(getKeyBlade(40)).toBe(getKeyBlade(KEY_CUTS));
  });
});

describe("fitHand", () => {
  it("keeps short words large and shrinks long ones to a readable size", () => {
    expect(fitHand("Ali", 76, 9)).toBe(76);
    expect(fitHand("a".repeat(18), 76, 9)).toBe(38);
    expect(fitHand("a".repeat(300), 76, 9)).toBe(32);
    expect(fitHand("", 32, 20)).toBe(32);
  });
});
