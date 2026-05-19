// edge annotations: floating labels positioned near the midpoint of
// the active edge path. rendered as absolutely positioned divs over
// the svg diagram area rather than foreignObject (simpler, better
// browser support).

const ANNOTATION_CLS = "am-annotation";
const VISIBLE_CLS = "is-visible";

// candidate distances along the perpendicular, in px
const OFFSETS = [40, 60, 90];

// --- pure geometry (exported for testing) ---

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function rectsOverlapArea(a: Rect, b: Rect): number {
  const overlapX = Math.max(
    0,
    Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x),
  );
  const overlapY = Math.max(
    0,
    Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y),
  );
  return overlapX * overlapY;
}

export function generateCandidates(
  mid: { x: number; y: number },
  normal: { nx: number; ny: number },
): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (const d of OFFSETS) {
    // positive side (typically above/left)
    out.push({ x: mid.x + normal.nx * d, y: mid.y + normal.ny * d });
    // negative side (typically below/right)
    out.push({ x: mid.x - normal.nx * d, y: mid.y - normal.ny * d });
  }
  return out;
}

export function bestCandidate(
  candidates: { x: number; y: number }[],
  nodeRects: Rect[],
  labelSize: { w: number; h: number },
): { x: number; y: number } {
  if (candidates.length === 0) return { x: 0, y: 0 };
  if (nodeRects.length === 0) return candidates[0];

  let bestPos = candidates[0];
  let bestOverlap = Infinity;

  for (const c of candidates) {
    // label is centred horizontally, anchored at bottom (transform: translate(-50%, -100%))
    const labelRect: Rect = {
      x: c.x - labelSize.w / 2,
      y: c.y - labelSize.h,
      w: labelSize.w,
      h: labelSize.h,
    };
    let totalOverlap = 0;
    for (const nr of nodeRects) {
      totalOverlap += rectsOverlapArea(labelRect, nr);
    }
    if (totalOverlap === 0) return c;
    if (totalOverlap < bestOverlap) {
      bestOverlap = totalOverlap;
      bestPos = c;
    }
  }

  return bestPos;
}

// --- dom-dependent positioning ---

// approximate label dimensions; used when the element hasn't been measured yet
const DEFAULT_LABEL_W = 180;
const DEFAULT_LABEL_H = 50;

export function showAnnotation(
  diagramEl: HTMLElement,
  svg: SVGSVGElement,
  edgePath: SVGPathElement,
  title: string,
  summary: string,
): void {
  hideAnnotation(diagramEl);

  const mid = edgeMidpoint(edgePath);
  if (!mid) return;

  const pos = svgToPixel(svg, diagramEl, mid.x, mid.y);
  if (!pos) return;

  const normal = edgeDirection(edgePath);
  const candidates = generateCandidates(pos, normal);
  const nodeRects = collectNodeRects(svg, diagramEl);

  const best = bestCandidate(candidates, nodeRects, {
    w: DEFAULT_LABEL_W,
    h: DEFAULT_LABEL_H,
  });

  const el = document.createElement("div");
  el.className = ANNOTATION_CLS;
  el.innerHTML =
    `<div class="am-annotation-title">${escapeHtml(title)}</div>` +
    `<div class="am-annotation-summary">${escapeHtml(summary)}</div>`;
  el.style.left = `${best.x}px`;
  el.style.top = `${best.y}px`;

  diagramEl.appendChild(el);

  // force reflow then show
  void el.offsetWidth;
  el.classList.add(VISIBLE_CLS);
}

export function hideAnnotation(diagramEl: HTMLElement): void {
  for (const el of diagramEl.querySelectorAll(`.${ANNOTATION_CLS}`)) {
    el.remove();
  }
}

// collect bounding rects for all nodes, relative to the diagram container
function collectNodeRects(svg: SVGSVGElement, container: HTMLElement): Rect[] {
  const containerRect = container.getBoundingClientRect();
  const rects: Rect[] = [];
  for (const node of svg.querySelectorAll<SVGGElement>("g.node")) {
    const r = node.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    rects.push({
      x: r.left - containerRect.left,
      y: r.top - containerRect.top,
      w: r.width,
      h: r.height,
    });
  }
  return rects;
}

function edgeMidpoint(
  path: SVGPathElement,
): { x: number; y: number } | null {
  try {
    const len = path.getTotalLength();
    if (!len || !Number.isFinite(len)) return null;
    const pt = path.getPointAtLength(len / 2);
    return { x: pt.x, y: pt.y };
  } catch {
    return null;
  }
}

// rough direction vector at the midpoint, used for perpendicular offset
function edgeDirection(
  path: SVGPathElement,
): { nx: number; ny: number } {
  try {
    const len = path.getTotalLength();
    if (!len || !Number.isFinite(len)) return { nx: 0, ny: -1 };
    const a = path.getPointAtLength(len * 0.45);
    const b = path.getPointAtLength(len * 0.55);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const mag = Math.sqrt(dx * dx + dy * dy) || 1;
    // perpendicular: rotate 90 degrees
    return { nx: -dy / mag, ny: dx / mag };
  } catch {
    return { nx: 0, ny: -1 };
  }
}

// convert svg coordinate space to pixel position relative to diagramEl
function svgToPixel(
  svg: SVGSVGElement,
  container: HTMLElement,
  sx: number,
  sy: number,
): { x: number; y: number } | null {
  const svgRect = svg.getBoundingClientRect();
  const containerRect = container.getBoundingClientRect();

  const viewBox = svg.viewBox?.baseVal;
  if (!viewBox || viewBox.width === 0 || viewBox.height === 0) {
    // no viewBox: svg coords map directly to rendered size
    const scaleX = svgRect.width / (svg.width.baseVal.value || svgRect.width);
    const scaleY = svgRect.height / (svg.height.baseVal.value || svgRect.height);
    return {
      x: sx * scaleX + svgRect.left - containerRect.left,
      y: sy * scaleY + svgRect.top - containerRect.top,
    };
  }

  const scaleX = svgRect.width / viewBox.width;
  const scaleY = svgRect.height / viewBox.height;
  return {
    x: (sx - viewBox.x) * scaleX + svgRect.left - containerRect.left,
    y: (sy - viewBox.y) * scaleY + svgRect.top - containerRect.top,
  };
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
