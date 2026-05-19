import { beforeEach, describe, expect, it } from "vitest";
import { Playback } from "../src/playback.js";
import { buildProgressBar } from "../src/ui/progressBar.js";
import type { Flow } from "../src/types.js";

function makeFlow(stepCount = 4): Flow {
  const kinds = ["request", "response", "reject", "request"] as const;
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

describe("progressBar rendering", () => {
  it("creates one segment per step", () => {
    const pb = new Playback(makeFlow(5));
    const { root } = buildProgressBar(pb);
    document.body.appendChild(root);
    const segs = root.querySelectorAll(".am-progress-seg");
    expect(segs.length).toBe(5);
  });

  it("root has am-progress class", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildProgressBar(pb);
    expect(root.classList.contains("am-progress")).toBe(true);
  });

  it("root has progressbar role", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildProgressBar(pb);
    expect(root.getAttribute("role")).toBe("progressbar");
  });

  it("sets aria-valuemin and aria-valuemax", () => {
    const pb = new Playback(makeFlow(6));
    const { root } = buildProgressBar(pb);
    expect(root.getAttribute("aria-valuemin")).toBe("1");
    expect(root.getAttribute("aria-valuemax")).toBe("6");
  });

  it("sets aria-valuenow to current step id", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildProgressBar(pb);
    expect(root.getAttribute("aria-valuenow")).toBe("1");
  });

  it("each segment carries data-kind matching step kind", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildProgressBar(pb);
    document.body.appendChild(root);
    const segs = root.querySelectorAll(".am-progress-seg");
    expect(segs[0].getAttribute("data-kind")).toBe("request");
    expect(segs[1].getAttribute("data-kind")).toBe("response");
    expect(segs[2].getAttribute("data-kind")).toBe("reject");
    expect(segs[3].getAttribute("data-kind")).toBe("request");
  });

  it("defaults missing kind to request", () => {
    const flow: Flow = {
      id: "t",
      title: "T",
      steps: [{ id: 1, edge: "e1", title: "A", summary: "a" }],
    };
    const pb = new Playback(flow);
    const { root } = buildProgressBar(pb);
    document.body.appendChild(root);
    expect(root.querySelector(".am-progress-seg")?.getAttribute("data-kind")).toBe("request");
  });
});

describe("progressBar state", () => {
  it("first segment is active on initial render", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildProgressBar(pb);
    document.body.appendChild(root);
    const segs = root.querySelectorAll(".am-progress-seg");
    expect(segs[0].classList.contains("is-active")).toBe(true);
    expect(segs[0].classList.contains("is-past")).toBe(false);
    expect(segs[0].classList.contains("is-future")).toBe(false);
  });

  it("future segments have is-future class", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildProgressBar(pb);
    document.body.appendChild(root);
    const segs = root.querySelectorAll(".am-progress-seg");
    expect(segs[1].classList.contains("is-future")).toBe(true);
    expect(segs[2].classList.contains("is-future")).toBe(true);
    expect(segs[3].classList.contains("is-future")).toBe(true);
  });

  it("update reflects step advancement", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildProgressBar(pb);
    document.body.appendChild(root);
    pb.next(false);
    update();
    const segs = root.querySelectorAll(".am-progress-seg");
    expect(segs[0].classList.contains("is-past")).toBe(true);
    expect(segs[0].classList.contains("is-active")).toBe(false);
    expect(segs[1].classList.contains("is-active")).toBe(true);
    expect(segs[1].classList.contains("is-future")).toBe(false);
    expect(segs[2].classList.contains("is-future")).toBe(true);
  });

  it("update reflects jump to last step", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildProgressBar(pb);
    document.body.appendChild(root);
    pb.jump(3);
    update();
    const segs = root.querySelectorAll(".am-progress-seg");
    expect(segs[0].classList.contains("is-past")).toBe(true);
    expect(segs[1].classList.contains("is-past")).toBe(true);
    expect(segs[2].classList.contains("is-past")).toBe(true);
    expect(segs[3].classList.contains("is-active")).toBe(true);
  });

  it("update reflects restart to first step", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildProgressBar(pb);
    document.body.appendChild(root);
    pb.next(false);
    pb.next(false);
    pb.restart();
    update();
    const segs = root.querySelectorAll(".am-progress-seg");
    expect(segs[0].classList.contains("is-active")).toBe(true);
    expect(segs[1].classList.contains("is-future")).toBe(true);
    expect(segs[2].classList.contains("is-future")).toBe(true);
  });

  it("updates aria-valuenow on step change", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildProgressBar(pb);
    pb.next(false);
    update();
    expect(root.getAttribute("aria-valuenow")).toBe("2");
  });

  it("updates aria-valuetext on step change", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildProgressBar(pb);
    pb.next(false);
    update();
    expect(root.getAttribute("aria-valuetext")).toBe("Step 2 of 4");
  });
});

describe("progressBar with single step", () => {
  it("renders one segment that is active", () => {
    const pb = new Playback(makeFlow(1));
    const { root } = buildProgressBar(pb);
    document.body.appendChild(root);
    const segs = root.querySelectorAll(".am-progress-seg");
    expect(segs.length).toBe(1);
    expect(segs[0].classList.contains("is-active")).toBe(true);
  });
});
