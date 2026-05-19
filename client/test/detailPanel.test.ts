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
  it("header contains badge then title in order", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildDetailPanel(pb, DETAILS);
    document.body.appendChild(root);

    const header = root.querySelector(".am-detail-header") as HTMLElement;
    expect(header).not.toBeNull();

    const children = Array.from(header.children);
    const classes = children.map((c) => c.className);
    expect(classes).toEqual(["am-detail-step", "am-detail-title"]);
  });

  it("badge shows step number and total", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildDetailPanel(pb, DETAILS);
    document.body.appendChild(root);

    const badge = root.querySelector(".am-detail-step") as HTMLElement;
    expect(badge.textContent).toBe("Step 1 / 3");
  });

  it("badge updates data-kind to match current step", () => {
    const pb = new Playback(makeFlow());
    const { root, update } = buildDetailPanel(pb, DETAILS);
    document.body.appendChild(root);

    const badge = root.querySelector(".am-detail-step") as HTMLElement;
    expect(badge.dataset.kind).toBe("request");

    pb.next();
    update();
    expect(badge.dataset.kind).toBe("response");

    pb.next();
    update();
    expect(badge.dataset.kind).toBe("internal");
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

    const badge = root.querySelector(".am-detail-step") as HTMLElement;
    const title = root.querySelector(".am-detail-title") as HTMLElement;
    expect(badge.textContent).toBe("");
    expect(title.textContent).toBe("");
  });
});
