import { describe, expect, it } from "vitest";

import { getCamera, getFlight, HOLD_STARTS, JOURNEY_LENGTH, locate, SCENES, TRAVEL } from "../camera";
import { canEditAs, createDesk, deskReducer, MAX_ITEMS, MY_NOTE_ID, SAMPLE_TEXT, toShape, toTapeEntries } from "../desk";
import { guessType } from "../guess-type";

describe("guessType", () => {
  it.each([
    ["Send the launch email by Friday", "Action", "Send"],
    ["We need to talk to legal", "Action", "need to"],
    ["Which payment provider?", "Question", "?"],
    ["how do we price this", "Question", "how"],
    ["We'll go with Stripe", "Decision", "We'll go"],
    ["Should we go with Stripe?", "Question", "?"],
    ["https://example.com/brief", "Reference", "https://example.com/brief"],
    ["The office closes at six", "Information", ""],
  ])("reads %j as %s", (text, type, clue) => {
    expect(guessType(text)).toEqual({ type, clue });
  });

  it("says nothing about an empty note", () => {
    expect(guessType("   ").type).toBeNull();
  });
});

describe("camera", () => {
  it("rests on every scene and ends on the last one", () => {
    HOLD_STARTS.forEach((start, index) => {
      expect(locate(start + 0.01)).toMatchObject({ index, next: null });
    });
    expect(locate(JOURNEY_LENGTH + 5)).toMatchObject({ index: SCENES.length - 1, next: null, rest: 1 });
    expect(locate(-1)).toMatchObject({ index: 0, rest: 0 });
  });

  it("moves without a jump at either end of a trip", () => {
    const leave = SCENES[0].hold;
    const before = getCamera(locate(leave));
    const after = getCamera(locate(leave + 0.0001));
    const arrive = getCamera(locate(leave + TRAVEL - 0.0001));
    expect(after.x).toBeCloseTo(before.x, 3);
    expect(after.scale).toBeCloseTo(1, 2);
    expect(arrive.x).toBeCloseTo(SCENES[1].x, 3);
  });

  it("starts and ends the note's flight exactly on its places", () => {
    const from = { x: 10, y: 20, scale: 1, rotate: -2 };
    const to = { x: 400, y: 80, scale: 0.5, rotate: 1 };
    expect(getFlight(from, to, 0)).toEqual(from);
    const end = getFlight(from, to, 1);
    expect(end.x).toBeCloseTo(400);
    expect(end.y).toBeCloseTo(80);
    expect(end.scale).toBeCloseTo(0.5);
  });
});

describe("desk", () => {
  const start = createDesk(1_000_000);

  it("keeps typing in one note as one line of history", () => {
    let desk = deskReducer(start, { type: "write", id: MY_NOTE_ID, text: "Ca", at: 1 });
    desk = deskReducer(desk, { type: "write", id: MY_NOTE_ID, text: "Call Sam", at: 2 });
    expect(desk.events).toHaveLength(start.events.length + 1);
    expect(desk.events.at(-1)).toMatchObject({ who: "You", what: "wrote a note", at: 2 });
    expect(desk.events.at(-1).items.find(({ id }) => id === MY_NOTE_ID).text).toBe("Call Sam");
  });

  it("calls a later edit a change", () => {
    let desk = deskReducer(start, { type: "write", id: MY_NOTE_ID, text: "Call Sam", at: 1 });
    desk = deskReducer(desk, { type: "move", id: MY_NOTE_ID, fx: 0.2, fy: 0.2, at: 2 });
    desk = deskReducer(desk, { type: "write", id: MY_NOTE_ID, text: "Call Sam today", at: 3 });
    expect(desk.events.slice(-3).map(({ what }) => what)).toEqual(["wrote a note", "moved something", "changed a note"]);
  });

  it("fills in the sample only when nothing was written", () => {
    const filled = deskReducer(start, { type: "use-sample", at: 1 });
    expect(filled.items.find(({ id }) => id === MY_NOTE_ID).text).toBe(SAMPLE_TEXT);
    const own = deskReducer(start, { type: "write", id: MY_NOTE_ID, text: "Mine", at: 1 });
    expect(deskReducer(own, { type: "use-sample", at: 2 })).toBe(own);
  });

  it("stops at the most items a mat can hold", () => {
    let desk = start;
    for (let i = 0; i < 40; i += 1) desk = deskReducer(desk, { type: "add", item: { kind: "circle", fx: 0, fy: 0, dx: 40, dy: 40 }, at: i });
    expect(desk.items).toHaveLength(MAX_ITEMS);
  });

  it("follows the app's rules for who can edit", () => {
    expect(canEditAs("Lead", true)).toBe(true);
    expect(canEditAs("Contributor", false)).toBe(true);
    expect(canEditAs("Contributor", true)).toBe(false);
    expect(canEditAs("Viewer", false)).toBe(false);
  });

  it("quotes notes, not shapes, on the tape", () => {
    expect(toTapeEntries(start.events).map(({ quote }) => quote)).toEqual(["Ship the new checkout", "Which payment provider?", "", ""]);
  });

  it("ignores a shape that is only a click", () => {
    const size = { width: 1000, height: 500 };
    expect(toShape("circle", { x: 10, y: 10 }, { x: 14, y: 12 }, size)).toBeNull();
    expect(toShape("circle", { x: 300, y: 200 }, { x: 100, y: 100 }, size)).toEqual({ kind: "circle", fx: 0.2, fy: 0.3, dx: 200, dy: 100 });
    expect(toShape("arrow", { x: 300, y: 200 }, { x: 100, y: 200 }, size)).toMatchObject({ dx: -200, dy: 0 });
  });
});
