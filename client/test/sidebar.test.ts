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

describe("sidebar produces right panel and bottom bar", () => {
  it("returns rightPanel and bottomBar elements", () => {
    const pb = new Playback(makeFlow());
    const { rightPanel, bottomBar } = buildSidebar(pb, EMPTY_DETAILS);
    expect(rightPanel).toBeInstanceOf(HTMLElement);
    expect(bottomBar).toBeInstanceOf(HTMLElement);
  });

  it("right panel contains detail and step list", () => {
    const pb = new Playback(makeFlow());
    const { rightPanel } = buildSidebar(pb, EMPTY_DETAILS);
    document.body.appendChild(rightPanel);

    expect(rightPanel.querySelector(".am-detail")).not.toBeNull();
    expect(rightPanel.querySelector(".am-steplist")).not.toBeNull();
  });

  it("bottom bar contains title, controls, legend, and timeline", () => {
    const pb = new Playback(makeFlow());
    const { bottomBar } = buildSidebar(pb, EMPTY_DETAILS);
    document.body.appendChild(bottomBar);

    expect(bottomBar.querySelector(".am-bar-title")).not.toBeNull();
    expect(bottomBar.querySelector(".am-controls")).not.toBeNull();
    expect(bottomBar.querySelector(".am-legend")).not.toBeNull();
    expect(bottomBar.querySelector(".am-timeline-rail")).not.toBeNull();
  });

  it("title text matches flow title", () => {
    const pb = new Playback(makeFlow());
    const { bottomBar } = buildSidebar(pb, EMPTY_DETAILS);
    document.body.appendChild(bottomBar);

    const title = bottomBar.querySelector(".am-bar-title") as HTMLElement;
    expect(title.textContent).toBe("Test Flow");
  });

  it("description is set as title attribute on the heading", () => {
    const pb = new Playback(makeFlow());
    const { bottomBar } = buildSidebar(pb, EMPTY_DETAILS);
    document.body.appendChild(bottomBar);

    const title = bottomBar.querySelector(".am-bar-title") as HTMLElement;
    expect(title.getAttribute("title")).toBe("A longer description of the flow");
  });

  it("omits title attribute when flow has no description", () => {
    const pb = new Playback(makeFlow({ description: undefined }));
    const { bottomBar } = buildSidebar(pb, EMPTY_DETAILS);
    document.body.appendChild(bottomBar);

    const title = bottomBar.querySelector(".am-bar-title") as HTMLElement;
    expect(title.getAttribute("title")).toBeNull();
  });

  it("bar row children are ordered: title, controls, legend", () => {
    const pb = new Playback(makeFlow());
    const { bottomBar } = buildSidebar(pb, EMPTY_DETAILS);
    document.body.appendChild(bottomBar);

    const barRow = bottomBar.querySelector(".am-bar-row") as HTMLElement;
    const children = Array.from(barRow.children);
    const classes = children.map((c) => c.className.split(" ")[0]);
    expect(classes).toEqual(["am-bar-title", "am-controls", "am-legend"]);
  });
});
