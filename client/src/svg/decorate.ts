import type { Step } from "../types.js";

// css classes the controller toggles on svg elements.
export const CLS_ACTIVE_EDGE = "is-active-edge";
export const CLS_ACTIVE_NODE = "is-active";
export const CLS_DIMMED_NODE = "is-dimmed";
export const CLS_EDGE_REQUEST = "edge-kind-request";
export const CLS_EDGE_RESPONSE = "edge-kind-response";
export const CLS_EDGE_INTERNAL = "edge-kind-internal";
export const CLS_EDGE_REJECT = "edge-kind-reject";

const KIND_TO_CLASS: Record<string, string> = {
  request: CLS_EDGE_REQUEST,
  response: CLS_EDGE_RESPONSE,
  internal: CLS_EDGE_INTERNAL,
  reject: CLS_EDGE_REJECT,
};

// maps edge kind to the css custom property holding its stroke colour
const KIND_TO_VAR: Record<string, string> = {
  request: "--am-edge-default",
  response: "--am-edge-response",
  internal: "--am-edge-internal",
  reject: "--am-edge-reject",
};

const ALL_EDGE_KIND_CLASSES = [
  CLS_EDGE_REQUEST,
  CLS_EDGE_RESPONSE,
  CLS_EDGE_INTERNAL,
  CLS_EDGE_REJECT,
];

export function findEdgePath(svg: SVGSVGElement, edgeId: string): SVGPathElement | null {
  // exact match first (simple ids without mermaid prefix)
  const direct = svg.querySelector<SVGPathElement>(`path#${cssEscape(edgeId)}`);
  if (direct) return direct;

  // mermaid v11 prefixes ids with a dynamic timestamp: "mermaid-NNNN-e1".
  // match any path whose id ends with "-{edgeId}".
  for (const p of svg.querySelectorAll<SVGPathElement>("path.flowchart-link")) {
    const id = p.getAttribute("id");
    if (id && (id === edgeId || id.endsWith(`-${edgeId}`))) return p;
  }

  // wrapped in a group (older mermaid versions)
  const wrap = svg.querySelector<SVGPathElement>(
    `g[id^="L_"][id*="${cssEscape(edgeId)}"] path.flowchart-link`,
  );
  return wrap ?? null;
}

export function findNodeGroup(svg: SVGSVGElement, nodeId: string): SVGGElement | null {
  const byData = svg.querySelector<SVGGElement>(`g[data-id="${cssEscape(nodeId)}"]`);
  if (byData) return byData;

  // mermaid v11 uses id="mermaid-NNNN-flowchart-{nodeId}-{idx}".
  // match any g.node whose id contains "flowchart-{nodeId}-".
  const escaped = cssEscape(nodeId);
  const byId = svg.querySelector<SVGGElement>(`g.node[id$="-flowchart-${escaped}-0"]`)
    ?? svg.querySelector<SVGGElement>(`g.node[id*="-flowchart-${escaped}-"]`)
    ?? svg.querySelector<SVGGElement>(`g.node[id*="flowchart-${escaped}-"]`)
    ?? svg.querySelector<SVGGElement>(`g.node[id*="${escaped}"]`);
  return byId ?? null;
}

export function resetSvg(svg: SVGSVGElement): void {
  for (const edge of svg.querySelectorAll<SVGPathElement>("path.flowchart-link, g.edgePaths path")) {
    edge.classList.remove(CLS_ACTIVE_EDGE, ...ALL_EDGE_KIND_CLASSES);
    edge.style.removeProperty("opacity");
    edge.style.removeProperty("stroke");
    edge.style.removeProperty("stroke-width");
    edge.style.removeProperty("stroke-dasharray");
    edge.style.removeProperty("stroke-dashoffset");
  }
  for (const node of svg.querySelectorAll<SVGGElement>("g.node")) {
    node.classList.remove(CLS_ACTIVE_NODE, CLS_DIMMED_NODE);
  }
}

export function applyStep(
  svg: SVGSVGElement,
  step: Step,
  edgeEndpoints: { src: string | null; dst: string | null },
): SVGPathElement | null {
  resetSvg(svg);

  const kind = step.kind ?? "request";
  const kindCls = KIND_TO_CLASS[kind] ?? CLS_EDGE_REQUEST;
  const edge = findEdgePath(svg, step.edge);
  if (edge) {
    edge.classList.add(CLS_ACTIVE_EDGE, kindCls);
    // inline styles override mermaid's internal <style> tag
    applyEdgeStroke(svg, edge, kind);
  }

  // determine which nodes light up: endpoints of the active edge + any
  // highlightNodes the author opted in to.
  const active = new Set<string>();
  if (edgeEndpoints.src) active.add(edgeEndpoints.src);
  if (edgeEndpoints.dst) active.add(edgeEndpoints.dst);
  for (const n of step.highlightNodes ?? []) {
    active.add(n);
  }

  for (const node of svg.querySelectorAll<SVGGElement>("g.node")) {
    const id = resolveNodeId(node);
    if (id && active.has(id)) {
      node.classList.add(CLS_ACTIVE_NODE);
    } else {
      node.classList.add(CLS_DIMMED_NODE);
    }
  }

  return edge;
}

export function resolveNodeId(g: SVGGElement): string | null {
  const data = g.getAttribute("data-id");
  if (data) return data;
  // mermaid uses id="flowchart-{nodeId}-{idx}" or with a prefix
  // "mermaid-NNNN-flowchart-{nodeId}-{idx}". extract the nodeId portion.
  const id = g.getAttribute("id");
  if (!id) return null;
  const fcIdx = id.indexOf("flowchart-");
  if (fcIdx !== -1) {
    const after = id.slice(fcIdx + "flowchart-".length);
    const parts = after.split("-");
    parts.pop(); // drop the trailing index
    return parts.join("-") || null;
  }
  return id;
}

// resolve stroke colour from css custom properties on the host element
// and apply as inline style so it beats mermaid's internal <style>.
function applyEdgeStroke(svg: SVGSVGElement, edge: SVGPathElement, kind: string): void {
  const varName = KIND_TO_VAR[kind] ?? "--am-edge-default";
  const host = svg.closest(".animated-mermaid-host");
  let colour = "";
  if (host) {
    colour = getComputedStyle(host).getPropertyValue(varName).trim();
    if (colour) edge.style.stroke = colour;
  }
  edge.style.strokeWidth = "3px";

  // style arrowhead markers referenced by this edge
  const markerEnd = edge.getAttribute("marker-end");
  if (markerEnd) {
    const marker = resolveMarker(svg, markerEnd);
    if (marker) {
      if (colour) marker.style.fill = colour;
      marker.setAttribute("markerWidth", "12");
      marker.setAttribute("markerHeight", "12");
      // clear mermaid's stroke on the marker path so fill shows cleanly
      const mp = marker.querySelector("path");
      if (mp) {
        mp.style.stroke = "none";
        if (colour) mp.style.fill = colour;
      }
    }
  }
}

function resolveMarker(svg: SVGSVGElement, ref: string): SVGMarkerElement | null {
  // marker-end is typically "url(#mermaid-xxx-flowchart-v2-pointEnd)"
  const match = ref.match(/url\(#(.+?)\)/);
  if (!match) return null;
  return svg.querySelector<SVGMarkerElement>(`#${CSS.escape(match[1])}`);
}

// compute a snappy edge-draw duration (ms) that scales with path length.
// short edges get a floor of 150ms; long edges cap at 500ms. this keeps
// the draw animation feeling quick regardless of edge geometry.
const DRAW_MIN_MS = 150;
const DRAW_MAX_MS = 500;
const DRAW_MS_PER_PX = 0.8;

export function edgeDrawDuration(pathLength: number): number {
  if (!Number.isFinite(pathLength) || pathLength <= 0) return DRAW_MIN_MS;
  return Math.round(
    Math.min(DRAW_MAX_MS, Math.max(DRAW_MIN_MS, pathLength * DRAW_MS_PER_PX)),
  );
}

export function cssEscape(value: string): string {
  // restricted escape for ids we expect: ascii word chars only. fall back to
  // CSS.escape when available.
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
    return CSS.escape(value);
  }
  return value.replace(/([^\w-])/g, "\\$1");
}
