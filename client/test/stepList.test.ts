import { beforeEach, describe, expect, it } from "vitest";
import { Playback } from "../src/playback.js";
import { buildStepList } from "../src/ui/stepList.js";
import type { Flow } from "../src/types.js";

function makeFlow(stepCount = 4): Flow {
  const kinds = ["request", "response", "internal", "request"] as const;
  return {
    id: "test",
    title: "Test Flow",
    defaultStepMs: 50,
    steps: Array.from({ length: stepCount }, (_, i) => ({
      id: i + 1,
      edge: `e${i + 1}`,
      title: `Step ${i + 1}`,
      summary: `summary ${i + 1}`,
      kind: kinds[i % kinds.length],
    })),
  };
}

beforeEach(() => {
  document.body.innerHTML = "";
});

describe("stepList visited state", () => {
  it("initial render has no is-visited classes", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildStepList(pb);
    document.body.appendChild(root);

    const visited = root.querySelectorAll(".is-visited");
    expect(visited.length).toBe(0);
  });

  it("advancing one step marks the first step as is-visited", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildStepList(pb);
    document.body.appendChild(root);

    pb.next(false);
    update();

    const steps = root.querySelectorAll(".am-step");
    expect(steps[0].classList.contains("is-visited")).toBe(true);
    expect(steps[1].classList.contains("is-visited")).toBe(false);
  });

  it("active step does not have is-visited", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildStepList(pb);
    document.body.appendChild(root);

    pb.next(false);
    update();

    const steps = root.querySelectorAll(".am-step");
    expect(steps[1].classList.contains("is-active")).toBe(true);
    expect(steps[1].classList.contains("is-visited")).toBe(false);
  });

  it("future steps do not have is-visited", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildStepList(pb);
    document.body.appendChild(root);

    pb.next(false);
    update();

    const steps = root.querySelectorAll(".am-step");
    expect(steps[2].classList.contains("is-visited")).toBe(false);
    expect(steps[3].classList.contains("is-visited")).toBe(false);
  });

  it("jumping to last step marks all prior steps as is-visited", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildStepList(pb);
    document.body.appendChild(root);

    pb.jump(3);
    update();

    const steps = root.querySelectorAll(".am-step");
    expect(steps[0].classList.contains("is-visited")).toBe(true);
    expect(steps[1].classList.contains("is-visited")).toBe(true);
    expect(steps[2].classList.contains("is-visited")).toBe(true);
    expect(steps[3].classList.contains("is-visited")).toBe(false);
    expect(steps[3].classList.contains("is-active")).toBe(true);
  });

  it("restart clears all is-visited classes", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildStepList(pb);
    document.body.appendChild(root);

    pb.next(false);
    pb.next(false);
    update();

    pb.restart();
    update();

    const visited = root.querySelectorAll(".is-visited");
    expect(visited.length).toBe(0);
  });

  it("going back removes is-visited from the step we left", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildStepList(pb);
    document.body.appendChild(root);

    pb.next(false);
    pb.next(false);
    update();

    const steps = root.querySelectorAll(".am-step");
    expect(steps[0].classList.contains("is-visited")).toBe(true);
    expect(steps[1].classList.contains("is-visited")).toBe(true);

    pb.prev();
    update();

    expect(steps[0].classList.contains("is-visited")).toBe(true);
    expect(steps[1].classList.contains("is-active")).toBe(true);
    expect(steps[1].classList.contains("is-visited")).toBe(false);
  });
});

describe("stepList rendering", () => {
  it("creates one li per step", () => {
    const pb = new Playback(makeFlow(5));
    const { root } = buildStepList(pb);
    document.body.appendChild(root);

    const items = root.querySelectorAll(".am-step");
    expect(items.length).toBe(5);
  });

  it("sets data-kind on each step item", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildStepList(pb);
    document.body.appendChild(root);

    const items = root.querySelectorAll(".am-step");
    expect(items[0].getAttribute("data-kind")).toBe("request");
    expect(items[1].getAttribute("data-kind")).toBe("response");
    expect(items[2].getAttribute("data-kind")).toBe("internal");
  });

  it("first step is active on initial render", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildStepList(pb);
    document.body.appendChild(root);

    const items = root.querySelectorAll(".am-step");
    expect(items[0].classList.contains("is-active")).toBe(true);
  });

  it("step items have button role and are keyboard accessible", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildStepList(pb);
    document.body.appendChild(root);

    const item = root.querySelector(".am-step") as HTMLElement;
    expect(item.getAttribute("role")).toBe("button");
    expect(item.getAttribute("tabindex")).toBe("0");
  });
});

describe("stepList scroll affordance", () => {
  it("adds is-scrollable when content overflows", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildStepList(pb);
    document.body.appendChild(root);

    // simulate overflow: scrollHeight > clientHeight
    Object.defineProperty(root, "scrollHeight", { value: 400, configurable: true });
    Object.defineProperty(root, "clientHeight", { value: 200, configurable: true });
    Object.defineProperty(root, "scrollTop", { value: 0, writable: true, configurable: true });

    update();
    expect(root.classList.contains("is-scrollable")).toBe(true);
  });

  it("does not add is-scrollable when content fits", () => {
    const pb = new Playback(makeFlow(2));
    const { root, update } = buildStepList(pb);
    document.body.appendChild(root);

    // no overflow: scrollHeight equals clientHeight
    Object.defineProperty(root, "scrollHeight", { value: 200, configurable: true });
    Object.defineProperty(root, "clientHeight", { value: 200, configurable: true });
    Object.defineProperty(root, "scrollTop", { value: 0, writable: true, configurable: true });

    update();
    expect(root.classList.contains("is-scrollable")).toBe(false);
  });

  it("removes is-scrollable when scrolled to bottom", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildStepList(pb);
    document.body.appendChild(root);

    Object.defineProperty(root, "scrollHeight", { value: 400, configurable: true });
    Object.defineProperty(root, "clientHeight", { value: 200, configurable: true });
    Object.defineProperty(root, "scrollTop", { value: 200, writable: true, configurable: true });

    update();
    expect(root.classList.contains("is-scrollable")).toBe(false);
  });

  it("restores is-scrollable when scrolled back up from bottom", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildStepList(pb);
    document.body.appendChild(root);

    Object.defineProperty(root, "scrollHeight", { value: 400, configurable: true });
    Object.defineProperty(root, "clientHeight", { value: 200, configurable: true });
    Object.defineProperty(root, "scrollTop", { value: 200, writable: true, configurable: true });

    update();
    expect(root.classList.contains("is-scrollable")).toBe(false);

    // scroll back up
    Object.defineProperty(root, "scrollTop", { value: 50, writable: true, configurable: true });
    update();
    expect(root.classList.contains("is-scrollable")).toBe(true);
  });

  it("responds to scroll events", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildStepList(pb);
    document.body.appendChild(root);

    Object.defineProperty(root, "scrollHeight", { value: 400, configurable: true });
    Object.defineProperty(root, "clientHeight", { value: 200, configurable: true });
    Object.defineProperty(root, "scrollTop", { value: 0, writable: true, configurable: true });

    // trigger the scroll event to pick up the overflow
    root.dispatchEvent(new Event("scroll"));
    expect(root.classList.contains("is-scrollable")).toBe(true);

    // scroll to bottom
    Object.defineProperty(root, "scrollTop", { value: 200, writable: true, configurable: true });
    root.dispatchEvent(new Event("scroll"));
    expect(root.classList.contains("is-scrollable")).toBe(false);
  });

  it("tolerates near-bottom scroll position within threshold", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildStepList(pb);
    document.body.appendChild(root);

    Object.defineProperty(root, "scrollHeight", { value: 400, configurable: true });
    Object.defineProperty(root, "clientHeight", { value: 200, configurable: true });
    // 2px from the bottom - should count as "at bottom"
    Object.defineProperty(root, "scrollTop", { value: 198, writable: true, configurable: true });

    update();
    expect(root.classList.contains("is-scrollable")).toBe(false);
  });
});
