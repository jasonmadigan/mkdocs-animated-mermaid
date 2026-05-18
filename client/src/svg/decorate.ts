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

const ALL_EDGE_KIND_CLASSES = [
  CLS_EDGE_REQUEST,
  CLS_EDGE_RESPONSE,
  CLS_EDGE_INTERNAL,
  CLS_EDGE_REJECT,
];

export function findEdgePath(svg: SVGSVGElement, edgeId: string): SVGPathElement | null {
  // mermaid v11+ uses path[id="<edgeId>"] for user-assigned edge ids.
  const direct = svg.querySelector<SVGPathElement>(`path#${cssEscape(edgeId)}`);
  if (direct) {
    return direct;
  }
  // some mermaid versions wrap the path inside a group prefixed with the id.
  const wrap = svg.querySelector<SVGPathElement>(
    `g[id^="L_"][id*="${cssEscape(edgeId)}"] path.flowchart-link`,
  );
  return wrap ?? null;
}

export function findNodeGroup(svg: SVGSVGElement, nodeId: string): SVGGElement | null {
  // mermaid stores node ids on group elements as either data-id or id="flowchart-<id>".
  const byData = svg.querySelector<SVGGElement>(`g[data-id="${cssEscape(nodeId)}"]`);
  if (byData) return byData;
  const byClass = svg.querySelector<SVGGElement>(`g.node[id*="${cssEscape(nodeId)}"]`);
  return byClass ?? null;
}

export function resetSvg(svg: SVGSVGElement): void {
  for (const edge of svg.querySelectorAll<SVGPathElement>("path.flowchart-link, g.edgePaths path")) {
    edge.classList.remove(CLS_ACTIVE_EDGE, ...ALL_EDGE_KIND_CLASSES);
    edge.style.removeProperty("opacity");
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

  const kindCls = KIND_TO_CLASS[step.kind ?? "request"] ?? CLS_EDGE_REQUEST;
  const edge = findEdgePath(svg, step.edge);
  if (edge) {
    edge.classList.add(CLS_ACTIVE_EDGE, kindCls);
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
  // mermaid uses id="flowchart-<nodeId>-<idx>" on .node groups.
  const id = g.getAttribute("id");
  if (id && id.startsWith("flowchart-")) {
    const parts = id.slice("flowchart-".length).split("-");
    parts.pop();
    return parts.join("-") || null;
  }
  return id;
}

export function cssEscape(value: string): string {
  // restricted escape for ids we expect: ascii word chars only. fall back to
  // CSS.escape when available.
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
    return CSS.escape(value);
  }
  return value.replace(/([^\w-])/g, "\\$1");
}
