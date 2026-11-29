import { describe, expect, it } from "vitest";
import { createEmitThrottle } from "../emit-throttle";

// Manual clock + frame queue so the throttle runs deterministically.
const createClock = () => {
  let time = 0;
  let frames = [];
  let nextId = 1;
  return {
    now: () => time,
    schedule: (fn) => {
      const id = nextId++;
      frames.push({ id, fn });
      return id;
    },
    cancel: (id) => {
      frames = frames.filter((frame) => frame.id !== id);
    },
    // Advance time by one 60 Hz frame and run the callbacks scheduled for it.
    frame(ms = 1000 / 60) {
      time += ms;
      const due = frames;
      frames = [];
      due.forEach((frame) => frame.fn());
    },
    get scheduled() {
      return frames.length;
    },
  };
};

const setup = (interval = 33) => {
  const clock = createClock();
  const sent = [];
  const throttle = createEmitThrottle((payload) => sent.push(payload), {
    interval,
    now: clock.now,
    schedule: clock.schedule,
    cancel: clock.cancel,
  });
  return { clock, sent, throttle };
};

describe("createEmitThrottle", () => {
  it("sends on the next frame, not synchronously", () => {
    const { clock, sent, throttle } = setup();
    throttle.push("a", { x: 1 });
    expect(sent).toEqual([]);
    clock.frame();
    expect(sent).toEqual([{ x: 1 }]);
  });

  it("caps each key at ~30 Hz when pushed every 60 Hz frame", () => {
    const { clock, sent, throttle } = setup();
    for (let i = 0; i < 60; i += 1) {
      throttle.push("a", { x: i });
      clock.frame();
    }
    // One second of 60 Hz input -> about 30 sends.
    expect(sent.length).toBeGreaterThanOrEqual(28);
    expect(sent.length).toBeLessThanOrEqual(31);
  });

  it("drops intermediate values: the latest pushed value wins", () => {
    const { clock, sent, throttle } = setup();
    throttle.push("a", { x: 1 });
    clock.frame(); // sends x:1
    throttle.push("a", { x: 2 });
    throttle.push("a", { x: 3 });
    clock.frame(); // too soon after the last send
    throttle.push("a", { x: 4 });
    clock.frame();
    clock.frame();
    expect(sent).toEqual([{ x: 1 }, { x: 4 }]);
  });

  it("throttles keys independently", () => {
    const { clock, sent, throttle } = setup();
    throttle.push("a", "a1");
    throttle.push("b", "b1");
    clock.frame();
    expect(sent).toEqual(["a1", "b1"]);
  });

  it("final() sends immediately and discards the pending value for that key", () => {
    const { clock, sent, throttle } = setup();
    throttle.push("a", { x: 1 });
    clock.frame();
    throttle.push("a", { x: 2 }); // pending, not yet due
    throttle.final("a", { x: 9 });
    expect(sent).toEqual([{ x: 1 }, { x: 9 }]);
    clock.frame();
    clock.frame();
    clock.frame();
    expect(sent).toEqual([{ x: 1 }, { x: 9 }]); // x:2 never arrives after the final
  });

  it("stops scheduling frames when nothing is pending, and cancel() clears", () => {
    const { clock, sent, throttle } = setup();
    throttle.push("a", 1);
    clock.frame();
    expect(clock.scheduled).toBe(0);
    throttle.push("a", 2);
    throttle.cancel();
    clock.frame();
    clock.frame();
    expect(sent).toEqual([1]);
    expect(throttle.pendingCount).toBe(0);
  });
});
