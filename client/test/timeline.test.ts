import { beforeEach, describe, expect, it } from "vitest";
import { Playback } from "../src/playback.js";
import { buildTimeline } from "../src/ui/timeline.js";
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

describe("timeline rendering", () => {
  it("creates one node per step", () => {
    const pb = new Playback(makeFlow(5));
    const { root } = buildTimeline(pb);
    document.body.appendChild(root);
    const nodes = root.querySelectorAll(".am-timeline-node");
    expect(nodes.length).toBe(5);
  });

  it("root has am-timeline-rail class", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildTimeline(pb);
    expect(root.classList.contains("am-timeline-rail")).toBe(true);
  });

  it("root has slider role", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildTimeline(pb);
    expect(root.getAttribute("role")).toBe("slider");
  });

  it("includes a track element", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildTimeline(pb);
    document.body.appendChild(root);
    expect(root.querySelector(".am-timeline-track")).not.toBeNull();
  });

  it("each node has a dot and number", () => {
    const pb = new Playback(makeFlow(3));
    const { root } = buildTimeline(pb);
    document.body.appendChild(root);
    const nodes = root.querySelectorAll(".am-timeline-node");
    nodes.forEach((node) => {
      expect(node.querySelector(".am-timeline-dot")).not.toBeNull();
      expect(node.querySelector(".am-timeline-num")).not.toBeNull();
    });
  });

  it("sets data-kind on each node", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildTimeline(pb);
    document.body.appendChild(root);
    const nodes = root.querySelectorAll(".am-timeline-node");
    expect(nodes[0].getAttribute("data-kind")).toBe("request");
    expect(nodes[1].getAttribute("data-kind")).toBe("response");
    expect(nodes[2].getAttribute("data-kind")).toBe("reject");
    expect(nodes[3].getAttribute("data-kind")).toBe("request");
  });

  it("nodes are keyboard accessible", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildTimeline(pb);
    document.body.appendChild(root);
    const node = root.querySelector(".am-timeline-node") as HTMLElement;
    expect(node.getAttribute("role")).toBe("button");
    expect(node.getAttribute("tabindex")).toBe("0");
  });

  it("nodes have accessible labels", () => {
    const pb = new Playback(makeFlow(2));
    const { root } = buildTimeline(pb);
    document.body.appendChild(root);
    const nodes = root.querySelectorAll(".am-timeline-node");
    expect(nodes[0].getAttribute("aria-label")).toBe("Step 1: Step 1");
    expect(nodes[1].getAttribute("aria-label")).toBe("Step 2: Step 2");
  });

  it("sets aria-valuemin and aria-valuemax", () => {
    const pb = new Playback(makeFlow(6));
    const { root } = buildTimeline(pb);
    expect(root.getAttribute("aria-valuemin")).toBe("1");
    expect(root.getAttribute("aria-valuemax")).toBe("6");
  });
});

describe("timeline state", () => {
  it("first node is active on initial render", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildTimeline(pb);
    document.body.appendChild(root);
    const nodes = root.querySelectorAll(".am-timeline-node");
    expect(nodes[0].classList.contains("is-active")).toBe(true);
  });

  it("update reflects step advancement", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildTimeline(pb);
    document.body.appendChild(root);
    pb.next(false);
    update();
    const nodes = root.querySelectorAll(".am-timeline-node");
    expect(nodes[0].classList.contains("is-past")).toBe(true);
    expect(nodes[0].classList.contains("is-active")).toBe(false);
    expect(nodes[1].classList.contains("is-active")).toBe(true);
  });

  it("update reflects jump to last step", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildTimeline(pb);
    document.body.appendChild(root);
    pb.jump(3);
    update();
    const nodes = root.querySelectorAll(".am-timeline-node");
    expect(nodes[0].classList.contains("is-past")).toBe(true);
    expect(nodes[1].classList.contains("is-past")).toBe(true);
    expect(nodes[2].classList.contains("is-past")).toBe(true);
    expect(nodes[3].classList.contains("is-active")).toBe(true);
  });

  it("update reflects restart", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildTimeline(pb);
    document.body.appendChild(root);
    pb.next(false);
    pb.next(false);
    pb.restart();
    update();
    const nodes = root.querySelectorAll(".am-timeline-node");
    expect(nodes[0].classList.contains("is-active")).toBe(true);
    expect(nodes[1].classList.contains("is-past")).toBe(false);
  });

  it("clicking a node jumps to that step", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildTimeline(pb);
    document.body.appendChild(root);
    const nodes = root.querySelectorAll(".am-timeline-node");
    (nodes[2] as HTMLElement).click();
    update();
    expect(nodes[2].classList.contains("is-active")).toBe(true);
    expect(pb.index).toBe(2);
  });

  it("updates aria-valuenow on step change", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildTimeline(pb);
    pb.next(false);
    update();
    expect(root.getAttribute("aria-valuenow")).toBe("2");
  });

  it("updates aria-valuetext on step change", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildTimeline(pb);
    pb.next(false);
    update();
    expect(root.getAttribute("aria-valuetext")).toBe("Step 2 of 4");
  });
});

describe("timeline with single step", () => {
  it("renders one node that is active", () => {
    const pb = new Playback(makeFlow(1));
    const { root } = buildTimeline(pb);
    document.body.appendChild(root);
    const nodes = root.querySelectorAll(".am-timeline-node");
    expect(nodes.length).toBe(1);
    expect(nodes[0].classList.contains("is-active")).toBe(true);
  });
});
