import { beforeEach, describe, expect, it } from "vitest";
import { Controller } from "../src/controller.js";
import { edgeDrawDuration } from "../src/svg/decorate.js";
import type { Payload } from "../src/types.js";

function buildPayload(): Payload {
  return {
    flow: {
      id: "smoke",
      title: "Smoke",
      defaultStepMs: 50,
      steps: [
        { id: 1, edge: "e1", title: "First", summary: "first", kind: "request" },
        { id: 2, edge: "e2", title: "Second", summary: "second", kind: "response" },
      ],
    },
    block: {
      start_line: 1,
      end_line: 10,
      edge_ids: ["e1", "e2"],
      node_ids: ["a", "b"],
      // controller looks up edge_endpoints to drive node highlighting.
      // shape mirrors the python plugin payload.
      // typed loosely because BlockMeta excludes this field intentionally.
      // see plugin._block_summary.
      // @ts-expect-error extra field for endpoint lookup
      edge_endpoints: {
        e1: { src: "a", dst: "b" },
        e2: { src: "b", dst: "a" },
      },
    },
  };
}

function makeFakeMermaidSvg(): { host: HTMLElement; svg: SVGSVGElement } {
  const host = document.createElement("div");
  host.className = "animated-mermaid-host";
  const mermaid = document.createElement("div");
  mermaid.className = "mermaid";
  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg") as SVGSVGElement;
  // edges
  const path1 = document.createElementNS(svgNS, "path");
  path1.setAttribute("id", "e1");
  path1.setAttribute("class", "flowchart-link");
  const path2 = document.createElementNS(svgNS, "path");
  path2.setAttribute("id", "e2");
  path2.setAttribute("class", "flowchart-link");
  svg.appendChild(path1);
  svg.appendChild(path2);
  // nodes
  const nodeA = document.createElementNS(svgNS, "g");
  nodeA.setAttribute("class", "node");
  nodeA.setAttribute("data-id", "a");
  const nodeB = document.createElementNS(svgNS, "g");
  nodeB.setAttribute("class", "node");
  nodeB.setAttribute("data-id", "b");
  svg.appendChild(nodeA);
  svg.appendChild(nodeB);
  mermaid.appendChild(svg);
  host.appendChild(mermaid);
  document.body.appendChild(host);
  return { host, svg };
}

beforeEach(() => {
  document.body.innerHTML = "";
});

describe("Controller", () => {
  it("constructs layout with right panel and bottom bar", () => {
    const { host, svg } = makeFakeMermaidSvg();
    new Controller(host, svg, buildPayload());
    expect(host.querySelector(".am-right-panel")).not.toBeNull();
    expect(host.querySelector(".am-bottom-bar")).not.toBeNull();
    expect(host.querySelector(".am-main-row")).not.toBeNull();
  });

  it("renders step items in the right panel", () => {
    const { host, svg } = makeFakeMermaidSvg();
    new Controller(host, svg, buildPayload());
    const stepItems = host.querySelectorAll(".am-step");
    expect(stepItems.length).toBe(2);
  });

  it("applies initial dim state to svg nodes", () => {
    const { host, svg } = makeFakeMermaidSvg();
    new Controller(host, svg, buildPayload());
    const activeNodes = svg.querySelectorAll("g.node.is-active");
    expect(activeNodes.length).toBe(2);
  });

  it("clicking a step jumps to it", () => {
    const { host, svg } = makeFakeMermaidSvg();
    new Controller(host, svg, buildPayload());
    const step2 = host.querySelectorAll(".am-step")[1] as HTMLElement;
    step2.click();
    expect(step2.classList.contains("is-active")).toBe(true);
    const activeEdge = svg.querySelector("path.is-active-edge");
    expect(activeEdge?.getAttribute("id")).toBe("e2");
  });

  it("play then arrow right keyboard advances step", () => {
    const { host, svg } = makeFakeMermaidSvg();
    new Controller(host, svg, buildPayload());
    host.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
    const activeEdge = svg.querySelector("path.is-active-edge");
    expect(activeEdge?.getAttribute("id")).toBe("e2");
  });

  it("space toggles play state", () => {
    const { host, svg } = makeFakeMermaidSvg();
    new Controller(host, svg, buildPayload());
    const playBtn = host.querySelector(".am-play") as HTMLButtonElement;
    expect(playBtn.getAttribute("aria-label")).toBe("Play (Space)");
    host.dispatchEvent(new KeyboardEvent("keydown", { key: " " }));
    expect(playBtn.getAttribute("aria-label")).toBe("Pause (Space)");
  });

  it("R restarts to first step", () => {
    const { host, svg } = makeFakeMermaidSvg();
    new Controller(host, svg, buildPayload());
    const step2 = host.querySelectorAll(".am-step")[1] as HTMLElement;
    step2.click();
    host.dispatchEvent(new KeyboardEvent("keydown", { key: "r" }));
    const step1 = host.querySelectorAll(".am-step")[0];
    expect(step1.classList.contains("is-active")).toBe(true);
  });

  it("only one edge is active at a time", () => {
    const { host, svg } = makeFakeMermaidSvg();
    new Controller(host, svg, buildPayload());
    host.querySelectorAll(".am-step").forEach((el, idx) => {
      if (idx === 1) (el as HTMLElement).click();
    });
    expect(svg.querySelectorAll("path.is-active-edge").length).toBe(1);
  });

  it("bottom bar contains an edge type legend", () => {
    const { host, svg } = makeFakeMermaidSvg();
    new Controller(host, svg, buildPayload());
    const legend = host.querySelector(".am-legend");
    expect(legend).not.toBeNull();
    const items = host.querySelectorAll(".am-legend-item");
    expect(items.length).toBe(4);
  });

  it("bottom bar contains a timeline", () => {
    const { host, svg } = makeFakeMermaidSvg();
    new Controller(host, svg, buildPayload());
    const rail = host.querySelector(".am-timeline-rail");
    expect(rail).not.toBeNull();
    const nodes = host.querySelectorAll(".am-timeline-node");
    expect(nodes.length).toBe(2);
  });

  it("timeline updates on step navigation", () => {
    const { host, svg } = makeFakeMermaidSvg();
    new Controller(host, svg, buildPayload());
    const nodes = host.querySelectorAll(".am-timeline-node");
    expect(nodes[0].classList.contains("is-active")).toBe(true);
    // advance
    host.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
    expect(nodes[0].classList.contains("is-past")).toBe(true);
    expect(nodes[1].classList.contains("is-active")).toBe(true);
  });

  it("detail panel shows progress dots instead of badge", () => {
    const { host, svg } = makeFakeMermaidSvg();
    new Controller(host, svg, buildPayload());
    expect(host.querySelector(".am-detail-dots")).not.toBeNull();
    expect(host.querySelectorAll(".am-detail-dot").length).toBe(2);
    // old badge should not exist
    expect(host.querySelector(".am-detail-step")).toBeNull();
  });

  it("dimmed nodes shrink to dim opacity via class", () => {
    const { host, svg } = makeFakeMermaidSvg();
    // add a third node not on any edge to be sure it dims.
    const svgNS = "http://www.w3.org/2000/svg";
    const nodeC = document.createElementNS(svgNS, "g");
    nodeC.setAttribute("class", "node");
    nodeC.setAttribute("data-id", "c");
    svg.appendChild(nodeC);
    new Controller(host, svg, buildPayload());
    expect(nodeC.classList.contains("is-dimmed")).toBe(true);
  });
});

// mermaid v11 prefixes element ids with "mermaid-{timestamp}-".
// verify the controller resolves edges and nodes through the prefix.
function makePrefixedMermaidSvg(): { host: HTMLElement; svg: SVGSVGElement } {
  const host = document.createElement("div");
  host.className = "animated-mermaid-host";
  const mermaid = document.createElement("div");
  mermaid.className = "mermaid";
  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg") as SVGSVGElement;

  const prefix = "mermaid-1779183103911";

  // edges with prefixed ids
  const path1 = document.createElementNS(svgNS, "path");
  path1.setAttribute("id", `${prefix}-e1`);
  path1.setAttribute("class", "flowchart-link");
  const path2 = document.createElementNS(svgNS, "path");
  path2.setAttribute("id", `${prefix}-e2`);
  path2.setAttribute("class", "flowchart-link");
  svg.appendChild(path1);
  svg.appendChild(path2);

  // nodes with prefixed flowchart ids (no data-id)
  const nodeA = document.createElementNS(svgNS, "g");
  nodeA.setAttribute("class", "node default");
  nodeA.setAttribute("id", `${prefix}-flowchart-a-0`);
  const nodeB = document.createElementNS(svgNS, "g");
  nodeB.setAttribute("class", "node default");
  nodeB.setAttribute("id", `${prefix}-flowchart-b-1`);
  svg.appendChild(nodeA);
  svg.appendChild(nodeB);

  mermaid.appendChild(svg);
  host.appendChild(mermaid);
  document.body.appendChild(host);
  return { host, svg };
}

describe("Controller with mermaid-prefixed ids", () => {
  it("highlights edges by suffix match", () => {
    const { host, svg } = makePrefixedMermaidSvg();
    new Controller(host, svg, buildPayload());
    const active = svg.querySelector("path.is-active-edge");
    expect(active).not.toBeNull();
    expect(active?.getAttribute("id")).toContain("e1");
  });

  it("resolves node ids through flowchart prefix", () => {
    const { host, svg } = makePrefixedMermaidSvg();
    new Controller(host, svg, buildPayload());
    const activeNodes = svg.querySelectorAll("g.node.is-active");
    expect(activeNodes.length).toBe(2);
    const dimmedNodes = svg.querySelectorAll("g.node.is-dimmed");
    expect(dimmedNodes.length).toBe(0);
  });

  it("step navigation works with prefixed ids", () => {
    const { host, svg } = makePrefixedMermaidSvg();
    new Controller(host, svg, buildPayload());
    host.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight" }));
    const active = svg.querySelector("path.is-active-edge");
    expect(active?.getAttribute("id")).toContain("e2");
  });

  it("dims inactive nodes with prefixed ids", () => {
    const { host, svg } = makePrefixedMermaidSvg();
    const svgNS = "http://www.w3.org/2000/svg";
    const nodeC = document.createElementNS(svgNS, "g");
    nodeC.setAttribute("class", "node default");
    nodeC.setAttribute("id", "mermaid-1779183103911-flowchart-c-2");
    svg.appendChild(nodeC);
    new Controller(host, svg, buildPayload());
    expect(nodeC.classList.contains("is-dimmed")).toBe(true);
  });
});

describe("diagram scaling", () => {
  it("mermaid container fills diagram area for centering", () => {
    const { host } = makeFakeMermaidSvg();
    new Controller(host, makeFakeMermaidSvg().svg, buildPayload());
    const mermaidDiv = host.querySelector(".am-diagram .mermaid") as HTMLElement;
    expect(mermaidDiv).not.toBeNull();
  });

  it("svg inline max-width is removed so css can scale it", () => {
    const { host, svg } = makeFakeMermaidSvg();
    svg.style.maxWidth = "345.2px";
    new Controller(host, svg, buildPayload());
    expect(svg.style.maxWidth).toBe("");
  });

  it("svg width attribute is removed so viewBox drives scaling", () => {
    const { host, svg } = makeFakeMermaidSvg();
    svg.setAttribute("width", "100%");
    new Controller(host, svg, buildPayload());
    expect(svg.hasAttribute("width")).toBe(false);
  });
});

describe("edgeDrawDuration", () => {
  it("returns floor for very short paths", () => {
    expect(edgeDrawDuration(10)).toBe(150);
  });

  it("returns floor for zero-length paths", () => {
    expect(edgeDrawDuration(0)).toBe(150);
  });

  it("returns floor for negative lengths", () => {
    expect(edgeDrawDuration(-50)).toBe(150);
  });

  it("returns floor for NaN", () => {
    expect(edgeDrawDuration(NaN)).toBe(150);
  });

  it("returns floor for Infinity", () => {
    expect(edgeDrawDuration(Infinity)).toBe(150);
  });

  it("scales linearly for mid-range paths", () => {
    expect(edgeDrawDuration(300)).toBe(240);
  });

  it("caps at maximum for very long paths", () => {
    expect(edgeDrawDuration(2000)).toBe(500);
  });

  it("caps at maximum for paths at the threshold", () => {
    expect(edgeDrawDuration(625)).toBe(500);
  });

  it("returns floor for paths just at the floor boundary", () => {
    expect(edgeDrawDuration(187.5)).toBe(150);
  });
});
