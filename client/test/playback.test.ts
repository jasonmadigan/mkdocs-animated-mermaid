import { describe, expect, it, vi } from "vitest";
import { Playback } from "../src/playback.js";
import type { Flow } from "../src/types.js";

function makeFlow(steps = 3): Flow {
  return {
    id: "test",
    title: "Test",
    defaultStepMs: 100,
    steps: Array.from({ length: steps }, (_, i) => ({
      id: i + 1,
      edge: `e${i + 1}`,
      title: `Step ${i + 1}`,
      summary: "x",
      kind: "request",
    })),
  };
}

describe("Playback", () => {
  it("starts idle at index 0", () => {
    const pb = new Playback(makeFlow());
    expect(pb.state).toBe("idle");
    expect(pb.index).toBe(0);
  });

  it("play transitions to playing", () => {
    const pb = new Playback(makeFlow());
    pb.play();
    expect(pb.state).toBe("playing");
  });

  it("pause from playing transitions to paused", () => {
    const pb = new Playback(makeFlow());
    pb.play();
    pb.pause();
    expect(pb.state).toBe("paused");
  });

  it("toggle alternates between play and pause", () => {
    const pb = new Playback(makeFlow());
    pb.toggle();
    expect(pb.state).toBe("playing");
    pb.toggle();
    expect(pb.state).toBe("paused");
  });

  it("next advances by one and stays within bounds", () => {
    const pb = new Playback(makeFlow(3));
    pb.next(false);
    expect(pb.index).toBe(1);
    pb.next(false);
    expect(pb.index).toBe(2);
    pb.next(false);
    expect(pb.index).toBe(2);
  });

  it("autoTick at end goes idle when not looping", () => {
    const pb = new Playback(makeFlow(2));
    pb.play();
    pb.index = 1;
    pb.next(true);
    expect(pb.state).toBe("idle");
  });

  it("autoTick at end wraps when looping", () => {
    const pb = new Playback(makeFlow(2));
    pb.looping = true;
    pb.play();
    pb.index = 1;
    pb.next(true);
    expect(pb.index).toBe(0);
  });

  it("prev decrements and clamps at zero", () => {
    const pb = new Playback(makeFlow(3));
    pb.index = 2;
    pb.prev();
    expect(pb.index).toBe(1);
    pb.prev();
    pb.prev();
    expect(pb.index).toBe(0);
  });

  it("jump moves to a valid index and pauses if playing", () => {
    const pb = new Playback(makeFlow(3));
    pb.play();
    pb.jump(2);
    expect(pb.index).toBe(2);
    expect(pb.state).toBe("paused");
  });

  it("jump ignores out-of-range indices", () => {
    const pb = new Playback(makeFlow(2));
    pb.jump(5);
    expect(pb.index).toBe(0);
    pb.jump(-1);
    expect(pb.index).toBe(0);
  });

  it("cycleSpeed cycles 1x -> 1.5x -> 2x -> 1x", () => {
    const pb = new Playback(makeFlow());
    expect(pb.speed).toBe(1);
    pb.cycleSpeed();
    expect(pb.speed).toBe(1.5);
    pb.cycleSpeed();
    expect(pb.speed).toBe(2);
    pb.cycleSpeed();
    expect(pb.speed).toBe(1);
  });

  it("toggleLoop flips loop state", () => {
    const pb = new Playback(makeFlow());
    expect(pb.looping).toBe(false);
    pb.toggleLoop();
    expect(pb.looping).toBe(true);
  });

  it("restart returns to index 0 and idle", () => {
    const pb = new Playback(makeFlow(3));
    pb.play();
    pb.next(false);
    pb.restart();
    expect(pb.index).toBe(0);
    expect(pb.state).toBe("idle");
  });

  it("notifies listeners on state change", () => {
    const pb = new Playback(makeFlow());
    const fn = vi.fn();
    pb.onChange(fn);
    pb.play();
    pb.next(false);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("stepMsFor divides by speed and uses defaultStepMs", () => {
    const flow = makeFlow();
    flow.defaultStepMs = 1500;
    const pb = new Playback(flow);
    expect(pb.stepMsFor(0)).toBe(1500);
    pb.cycleSpeed();
    expect(pb.stepMsFor(0)).toBe(1000);
    pb.cycleSpeed();
    expect(pb.stepMsFor(0)).toBe(750);
  });

  it("stepMsFor honours per-step stepMs override", () => {
    const flow = makeFlow();
    flow.steps[1].stepMs = 200;
    const pb = new Playback(flow);
    expect(pb.stepMsFor(1)).toBe(200);
  });
});
