import { beforeEach, describe, expect, it } from "vitest";
import { Playback } from "../src/playback.js";
import { buildDetailPanel } from "../src/ui/detailPanel.js";
import type { Flow, StepDetails } from "../src/types.js";

function makeFlow(overrides?: Partial<Flow>): Flow {
  return {
    id: "test",
    title: "Test Flow",
    defaultStepMs: 50,
    steps: [
      { id: 1, edge: "e1", title: "First", summary: "first summary", kind: "request" },
      { id: 2, edge: "e2", title: "Second", summary: "second summary", kind: "response" },
      { id: 3, edge: "e3", title: "Third", summary: "third summary", kind: "internal" },
    ],
    ...overrides,
  };
}

const DETAILS: StepDetails = {
  1: "<p>Detail one</p>",
  2: "<p>Detail two</p>",
};

beforeEach(() => {
  document.body.innerHTML = "";
});

describe("detailPanel structure", () => {
  it("header contains title then dots row in order", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildDetailPanel(pb, DETAILS);
    document.body.appendChild(root);

    const header = root.querySelector(".am-detail-header") as HTMLElement;
    expect(header).not.toBeNull();

    const children = Array.from(header.children);
    const classes = children.map((c) => c.className);
    expect(classes).toEqual(["am-detail-title", "am-detail-dots"]);
  });

  it("creates one dot per step", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildDetailPanel(pb, DETAILS);
    document.body.appendChild(root);

    const dots = root.querySelectorAll(".am-detail-dot");
    expect(dots.length).toBe(3);
  });

  it("first dot is active on initial render", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildDetailPanel(pb, DETAILS);
    document.body.appendChild(root);

    const dots = root.querySelectorAll(".am-detail-dot");
    expect(dots[0].classList.contains("is-active")).toBe(true);
    expect(dots[1].classList.contains("is-active")).toBe(false);
  });

  it("dots update state on step change", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildDetailPanel(pb, DETAILS);
    document.body.appendChild(root);

    pb.next();
    update();

    const dots = root.querySelectorAll(".am-detail-dot");
    expect(dots[0].classList.contains("is-past")).toBe(true);
    expect(dots[1].classList.contains("is-active")).toBe(true);
    expect(dots[2].classList.contains("is-active")).toBe(false);
  });

  it("dots are clickable and jump to step", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildDetailPanel(pb, DETAILS);
    document.body.appendChild(root);

    const dots = root.querySelectorAll(".am-detail-dot");
    (dots[2] as HTMLElement).click();
    update();

    expect(dots[0].classList.contains("is-past")).toBe(true);
    expect(dots[1].classList.contains("is-past")).toBe(true);
    expect(dots[2].classList.contains("is-active")).toBe(true);
  });

  it("dots have accessible labels", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildDetailPanel(pb, DETAILS);
    document.body.appendChild(root);

    const dots = root.querySelectorAll(".am-detail-dot");
    expect(dots[0].getAttribute("aria-label")).toBe("Step 1: First");
    expect(dots[1].getAttribute("aria-label")).toBe("Step 2: Second");
  });

  it("title displays current step title", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildDetailPanel(pb, DETAILS);
    document.body.appendChild(root);

    const title = root.querySelector(".am-detail-title") as HTMLElement;
    expect(title.textContent).toBe("First");

    pb.next();
    update();
    expect(title.textContent).toBe("Second");
  });

  it("renders detail body html for current step", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildDetailPanel(pb, DETAILS);
    document.body.appendChild(root);

    const body = root.querySelector(".am-detail-body") as HTMLElement;
    expect(body.innerHTML).toBe("<p>Detail one</p>");
  });

  it("clears content when no step is available", () => {
    const flow = makeFlow({ steps: [] });
    const pb = new Playback(flow);
    const { root } = buildDetailPanel(pb, DETAILS);
    document.body.appendChild(root);

    const title = root.querySelector(".am-detail-title") as HTMLElement;
    expect(title.textContent).toBe("");
  });

  it("no badge element exists", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildDetailPanel(pb, DETAILS);
    document.body.appendChild(root);

    // the old badge class should not be present
    expect(root.querySelector(".am-detail-step")).toBeNull();
  });

  it("dots carry data-kind matching each step kind", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildDetailPanel(pb, DETAILS);
    document.body.appendChild(root);

    const dots = root.querySelectorAll(".am-detail-dot");
    expect(dots[0].getAttribute("data-kind")).toBe("request");
    expect(dots[1].getAttribute("data-kind")).toBe("response");
    expect(dots[2].getAttribute("data-kind")).toBe("internal");
  });
});
