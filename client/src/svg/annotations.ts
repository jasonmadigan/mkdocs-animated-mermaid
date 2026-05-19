// edge annotations: floating labels positioned near the midpoint of
// the active edge path. rendered as absolutely positioned divs over
// the svg diagram area rather than foreignObject (simpler, better
// browser support).

const ANNOTATION_CLS = "am-annotation";
const VISIBLE_CLS = "is-visible";
const OFFSET_PX = 60;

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

  // always offset above the edge midpoint to avoid overlapping nodes
  const offsetX = 0;
  const offsetY = -OFFSET_PX;

  const el = document.createElement("div");
  el.className = ANNOTATION_CLS;
  el.innerHTML =
    `<div class="am-annotation-title">${escapeHtml(title)}</div>` +
    `<div class="am-annotation-summary">${escapeHtml(summary)}</div>`;
  el.style.left = `${pos.x + offsetX}px`;
  el.style.top = `${pos.y + offsetY}px`;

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
