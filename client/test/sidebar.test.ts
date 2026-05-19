import { beforeEach, describe, expect, it } from "vitest";
import { Playback } from "../src/playback.js";
import { buildSidebar } from "../src/ui/sidebar.js";
import type { Flow, StepDetails } from "../src/types.js";

function makeFlow(overrides?: Partial<Flow>): Flow {
  return {
    id: "test",
    title: "Test Flow",
    description: "A longer description of the flow",
    defaultStepMs: 50,
    steps: [
      { id: 1, edge: "e1", title: "First", summary: "first", kind: "request" },
      { id: 2, edge: "e2", title: "Second", summary: "second", kind: "response" },
    ],
    ...overrides,
  };
}

const EMPTY_DETAILS: StepDetails = {};

beforeEach(() => {
  document.body.innerHTML = "";
});

describe("sidebar header compactness", () => {
  it("description is set as title attribute on the heading, not a visible paragraph", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildSidebar(pb, EMPTY_DETAILS);
    document.body.appendChild(root);

    const title = root.querySelector(".am-sidebar-title") as HTMLElement;
    expect(title.getAttribute("title")).toBe("A longer description of the flow");

    const desc = root.querySelector(".am-sidebar-desc");
    expect(desc).toBeNull();
  });

  it("omits title attribute when flow has no description", () => {
    const pb = new Playback(makeFlow({ description: undefined }));
    const { root } = buildSidebar(pb, EMPTY_DETAILS);
    document.body.appendChild(root);

    const title = root.querySelector(".am-sidebar-title") as HTMLElement;
    expect(title.getAttribute("title")).toBeNull();
  });

  it("controls bar is inside the sidebar header", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildSidebar(pb, EMPTY_DETAILS);
    document.body.appendChild(root);

    const header = root.querySelector(".am-sidebar-header") as HTMLElement;
    const controls = header.querySelector(".am-controls");
    expect(controls).not.toBeNull();
  });

  it("progress bar is inside the sidebar header", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildSidebar(pb, EMPTY_DETAILS);
    document.body.appendChild(root);

    const header = root.querySelector(".am-sidebar-header") as HTMLElement;
    const progress = header.querySelector(".am-progress");
    expect(progress).not.toBeNull();
  });

  it("header children are ordered: title, controls, progress", () => {
    const pb = new Playback(makeFlow());
    const { root } = buildSidebar(pb, EMPTY_DETAILS);
    document.body.appendChild(root);

    const header = root.querySelector(".am-sidebar-header") as HTMLElement;
    const children = Array.from(header.children);
    const classes = children.map((c) => c.className.split(" ")[0]);
    expect(classes).toEqual(["am-sidebar-title", "am-controls", "am-progress"]);
  });
});
