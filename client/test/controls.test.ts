import { beforeEach, describe, expect, it } from "vitest";
import { Playback } from "../src/playback.js";
import { buildControls } from "../src/ui/controls.js";
import type { Flow } from "../src/types.js";

function makeFlow(): Flow {
  return {
    id: "test",
    title: "Test Flow",
    defaultStepMs: 50,
    steps: [
      { id: 1, edge: "e1", title: "First", summary: "first", kind: "request" },
      { id: 2, edge: "e2", title: "Second", summary: "second", kind: "response" },
    ],
  };
}

beforeEach(() => {
  document.body.innerHTML = "";
});

describe("controls rendering", () => {
  it("renders all six buttons", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildControls(pb);
    document.body.appendChild(root);
    const buttons = root.querySelectorAll("button");
    expect(buttons.length).toBe(6);
  });

  it("play button uses aria-label for accessible name", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildControls(pb);
    document.body.appendChild(root);
    const play = root.querySelector(".am-play") as HTMLButtonElement;
    expect(play.getAttribute("aria-label")).toBe("Play");
  });

  it("play button contains an svg icon, not text", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildControls(pb);
    document.body.appendChild(root);
    const play = root.querySelector(".am-play") as HTMLButtonElement;
    expect(play.querySelector("svg")).not.toBeNull();
    // no visible text node
    const textNodes = Array.from(play.childNodes).filter(
      (n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim(),
    );
    expect(textNodes.length).toBe(0);
  });

  it("navigation buttons use aria-label", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildControls(pb);
    document.body.appendChild(root);
    expect(root.querySelector(".am-restart")?.getAttribute("aria-label")).toBe("Restart");
    expect(root.querySelector(".am-prev")?.getAttribute("aria-label")).toBe("Previous");
    expect(root.querySelector(".am-next")?.getAttribute("aria-label")).toBe("Next");
  });

  it("navigation buttons contain svg icons", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildControls(pb);
    document.body.appendChild(root);
    for (const cls of [".am-restart", ".am-prev", ".am-next"]) {
      const btn = root.querySelector(cls) as HTMLButtonElement;
      expect(btn.querySelector("svg"), `${cls} should contain svg`).not.toBeNull();
    }
  });

  it("speed button shows text label, not icon", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildControls(pb);
    document.body.appendChild(root);
    const speed = root.querySelector(".am-speed") as HTMLButtonElement;
    expect(speed.textContent).toBe("1x");
  });

  it("loop button uses aria-label", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildControls(pb);
    document.body.appendChild(root);
    const loop = root.querySelector(".am-loop") as HTMLButtonElement;
    expect(loop.getAttribute("aria-label")).toBe("Loop");
  });

  it("play button has am-btn-primary class", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildControls(pb);
    document.body.appendChild(root);
    const play = root.querySelector(".am-play") as HTMLButtonElement;
    expect(play.classList.contains("am-btn-primary")).toBe(true);
  });

  it("navigation buttons have am-btn-ghost class", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildControls(pb);
    document.body.appendChild(root);
    for (const cls of [".am-restart", ".am-prev", ".am-next"]) {
      const btn = root.querySelector(cls) as HTMLButtonElement;
      expect(btn.classList.contains("am-btn-ghost"), `${cls} should have am-btn-ghost`).toBe(true);
    }
  });

  it("speed and loop buttons have am-btn-toggle class", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildControls(pb);
    document.body.appendChild(root);
    const speed = root.querySelector(".am-speed") as HTMLButtonElement;
    const loop = root.querySelector(".am-loop") as HTMLButtonElement;
    expect(speed.classList.contains("am-btn-toggle")).toBe(true);
    expect(loop.classList.contains("am-btn-toggle")).toBe(true);
  });
});

describe("controls update", () => {
  it("toggles play icon to pause on play state", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildControls(pb);
    document.body.appendChild(root);
    pb.play();
    update();
    const play = root.querySelector(".am-play") as HTMLButtonElement;
    expect(play.getAttribute("aria-label")).toBe("Pause");
    expect(play.getAttribute("aria-pressed")).toBe("true");
  });

  it("speed button updates text on cycle", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildControls(pb);
    document.body.appendChild(root);
    pb.cycleSpeed();
    update();
    const speed = root.querySelector(".am-speed") as HTMLButtonElement;
    expect(speed.textContent).toBe("1.5x");
  });

  it("loop button gets is-on class when looping", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildControls(pb);
    document.body.appendChild(root);
    pb.toggleLoop();
    update();
    const loop = root.querySelector(".am-loop") as HTMLButtonElement;
    expect(loop.classList.contains("is-on")).toBe(true);
  });

  it("speed button gets is-on class when speed is not 1x", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildControls(pb);
    document.body.appendChild(root);
    pb.cycleSpeed();
    update();
    const speed = root.querySelector(".am-speed") as HTMLButtonElement;
    expect(speed.classList.contains("is-on")).toBe(true);
  });

  it("speed button loses is-on class when back to 1x", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildControls(pb);
    document.body.appendChild(root);
    // cycle through 1 -> 1.5 -> 2 -> 1
    pb.cycleSpeed();
    pb.cycleSpeed();
    pb.cycleSpeed();
    update();
    const speed = root.querySelector(".am-speed") as HTMLButtonElement;
    expect(speed.classList.contains("is-on")).toBe(false);
  });

  it("prev button disabled at first step", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildControls(pb);
    document.body.appendChild(root);
    update();
    const prev = root.querySelector(".am-prev") as HTMLButtonElement;
    expect(prev.disabled).toBe(true);
  });

  it("next button disabled at last step without looping", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildControls(pb);
    document.body.appendChild(root);
    pb.next(false);
    update();
    const next = root.querySelector(".am-next") as HTMLButtonElement;
    expect(next.disabled).toBe(true);
  });
});
