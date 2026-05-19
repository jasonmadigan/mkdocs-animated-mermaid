import type { StepKind } from "../types.js";

export interface LegendHandle {
  root: HTMLElement;
}

interface LegendEntry {
  kind: StepKind;
  label: string;
  dasharray: string | null;
}

const ENTRIES: LegendEntry[] = [
  { kind: "request", label: "request", dasharray: null },
  { kind: "response", label: "response", dasharray: "8 6" },
  { kind: "internal", label: "internal", dasharray: "2 4" },
  { kind: "reject", label: "reject", dasharray: null },
];

const SVG_NS = "http://www.w3.org/2000/svg";

export function buildLegend(): LegendHandle {
  const root = document.createElement("nav");
  root.className = "am-legend";
  root.setAttribute("aria-label", "Edge type legend");

  for (const entry of ENTRIES) {
    const item = document.createElement("span");
    item.className = "am-legend-item";
    item.dataset.kind = entry.kind;

    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("width", "24");
    svg.setAttribute("height", "10");
    svg.setAttribute("viewBox", "0 0 24 10");
    svg.setAttribute("aria-hidden", "true");

    const line = document.createElementNS(SVG_NS, "line");
    line.setAttribute("x1", "0");
    line.setAttribute("y1", "5");
    line.setAttribute("x2", "24");
    line.setAttribute("y2", "5");
    line.setAttribute("stroke", "currentColor");
    line.setAttribute("stroke-width", "2.5");
    line.setAttribute("stroke-linecap", "round");
    if (entry.dasharray) {
      line.setAttribute("stroke-dasharray", entry.dasharray);
    }

    svg.appendChild(line);
    item.appendChild(svg);

    const label = document.createElement("span");
    label.className = "am-legend-label";
    label.textContent = entry.label;

    item.appendChild(label);
    root.appendChild(item);
  }

  return { root };
}
