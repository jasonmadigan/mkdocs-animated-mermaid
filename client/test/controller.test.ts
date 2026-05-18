import { beforeEach, describe, expect, it } from "vitest";
import { Controller } from "../src/controller.js";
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
  it("constructs sidebar and applies initial dim state", () => {
    const { host, svg } = makeFakeMermaidSvg();
    new Controller(host, svg, buildPayload());
    const sidebar = host.querySelector(".am-sidebar");
    expect(sidebar).not.toBeNull();
    const stepItems = host.querySelectorAll(".am-step");
    expect(stepItems.length).toBe(2);
    // step 1 active by default, both endpoints lit.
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
    expect(playBtn.textContent).toBe("Play");
    host.dispatchEvent(new KeyboardEvent("keydown", { key: " " }));
    expect(playBtn.textContent).toBe("Pause");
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
