import { Playback } from "./playback.js";
import { showAnnotation, hideAnnotation } from "./svg/annotations.js";
import { applyStep, edgeDrawDuration, resetSvg } from "./svg/decorate.js";
import type { BlockMeta, Payload, StepDetails } from "./types.js";
import { buildSidebar } from "./ui/sidebar.js";

export class Controller {
  readonly host: HTMLElement;
  readonly svg: SVGSVGElement;
  readonly payload: Payload;

  private pb: Playback;
  private endpoints: Record<string, { src: string; dst: string }>;
  private details: StepDetails;
  private timer: number | null = null;
  private currentAnim: Animation | null = null;
  private layout: HTMLElement;
  private diagramWrap: HTMLElement;
  private sidebar: ReturnType<typeof buildSidebar>;
  private activeEdge: SVGPathElement | null = null;
  private activeTitle = "";
  private activeSummary = "";

  constructor(host: HTMLElement, svg: SVGSVGElement, payload: Payload) {
    this.host = host;
    this.svg = svg;
    this.payload = payload;
    this.pb = new Playback(payload.flow);
    this.endpoints = endpointsFromBlock(payload.block);
    this.details = collectStepDetails(payload.flow.steps.map((s) => s.id));

    this.layout = document.createElement("div");
    this.layout.className = "am-layout";

    // left column: diagram
    this.diagramWrap = document.createElement("div");
    this.diagramWrap.className = "am-diagram";

    // move the rendered mermaid container (parent of svg) into the diagram wrap.
    const mermaidNode = host.querySelector(".mermaid");
    if (mermaidNode && mermaidNode.parentElement === host) {
      this.diagramWrap.appendChild(mermaidNode);
    }

    this.sidebar = buildSidebar(this.pb, this.details);

    // layout D: left column + right panel, then bottom bar full-width below
    const mainRow = document.createElement("div");
    mainRow.className = "am-main-row";
    mainRow.appendChild(this.diagramWrap);
    mainRow.appendChild(this.sidebar.rightPanel);

    this.layout.appendChild(mainRow);
    this.layout.appendChild(this.sidebar.bottomBar);
    host.appendChild(this.layout);

    // clear mermaid's inline max-width and width attribute so css
    // governs scaling. mermaid sets width="100%" which pins the svg
    // to container width; removing it lets the viewBox scale to fill
    // whichever dimension (width or height) is the tighter constraint.
    this.svg.style.maxWidth = "";
    this.svg.removeAttribute("width");

    this.pb.onChange(() => this.handleChange());
    this.bindKeys();

    // reposition annotations on resize
    window.addEventListener("resize", () => this.repositionAnnotation());

    // initial render: show step 0 in dim state.
    resetSvg(this.svg);
    this.handleChange();
  }

  private handleChange(): void {
    this.sidebar.update();
    this.runStepAnimation();
  }

  private runStepAnimation(): void {
    const step = this.pb.currentStep();
    if (!step) return;
    const ep = this.endpoints[step.edge] ?? { src: null, dst: null };
    const edge = applyStep(this.svg, step, ep);

    // cancel any pending tick.
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.currentAnim) {
      try {
        this.currentAnim.cancel();
      } catch {
        // ignore
      }
      this.currentAnim = null;
    }

    // edge annotation
    hideAnnotation(this.diagramWrap);
    this.activeEdge = edge;
    this.activeTitle = step.title;
    this.activeSummary = step.summary;
    if (edge) {
      showAnnotation(this.diagramWrap, this.svg, edge, step.title, step.summary);
    }

    if (!edge) {
      this.scheduleNextIfPlaying();
      return;
    }

    // edge draw duration scales with path length, not the step timer.
    // keeps the animation snappy for both auto-play and manual clicks.
    try {
      const length = edge.getTotalLength();
      if (length > 0 && Number.isFinite(length)) {
        const drawMs = edgeDrawDuration(length);
        edge.style.strokeDasharray = `${length}`;
        edge.style.strokeDashoffset = `${length}`;
        const animation = edge.animate(
          [
            { strokeDashoffset: `${length}` },
            { strokeDashoffset: "0" },
          ],
          {
            duration: drawMs,
            easing: "ease-out",
            fill: "forwards",
          },
        );
        this.currentAnim = animation;
        animation.addEventListener("finish", () => {
          if (this.currentAnim === animation) {
            edge.style.strokeDasharray = strokeDasharrayFor(step.kind ?? "request");
            this.currentAnim = null;
          }
        });
      }
    } catch {
      // getTotalLength can throw on some path shapes; ignore.
    }

    this.scheduleNextIfPlaying();
  }

  private scheduleNextIfPlaying(): void {
    if (this.pb.state !== "playing") return;
    const duration = this.pb.stepMsFor(this.pb.index);
    const gen = this.pb.generation;
    this.timer = window.setTimeout(() => {
      if (gen !== this.pb.generation) return;
      this.pb.next(true);
    }, duration);
  }

  private repositionAnnotation(): void {
    if (!this.activeEdge) return;
    hideAnnotation(this.diagramWrap);
    showAnnotation(this.diagramWrap, this.svg, this.activeEdge, this.activeTitle, this.activeSummary);
  }

  private bindKeys(): void {
    this.host.tabIndex = 0;
    this.host.addEventListener("keydown", (ev) => {
      if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
      const target = ev.target as HTMLElement | null;
      if (target && isTextInput(target)) return;
      switch (ev.key) {
        case " ":
          ev.preventDefault();
          this.pb.toggle();
          break;
        case "ArrowRight":
          ev.preventDefault();
          this.pb.next(false);
          break;
        case "ArrowLeft":
          ev.preventDefault();
          this.pb.prev();
          break;
        case "r":
        case "R":
          ev.preventDefault();
          this.pb.restart();
          break;
        default:
          break;
      }
    });
  }
}

function endpointsFromBlock(block?: BlockMeta): Record<string, { src: string; dst: string }> {
  const out: Record<string, { src: string; dst: string }> = {};
  const raw = (block as unknown as { edge_endpoints?: Record<string, { src: string; dst: string }> })
    ?.edge_endpoints;
  if (!raw) return out;
  for (const [eid, value] of Object.entries(raw)) {
    if (value && typeof value === "object" && "src" in value && "dst" in value) {
      out[eid] = { src: value.src, dst: value.dst };
    }
  }
  return out;
}

function collectStepDetails(stepIds: number[]): StepDetails {
  const out: StepDetails = {};
  for (const id of stepIds) {
    const anchor = `step-${id}`;
    let node = document.getElementById(anchor);
    // mkdocs/attr_list places the anchor as id on the heading. capture
    // the heading itself plus the following sibling content up to the next
    // heading of the same or higher level.
    if (!node) continue;
    const heading = node;
    const level = parseInt(heading.tagName.replace(/[^0-9]/g, ""), 10) || 3;
    const frag = document.createDocumentFragment();
    let cursor: Element | null = heading.nextElementSibling;
    while (cursor) {
      const tag = cursor.tagName.toLowerCase();
      const isHeading = /^h[1-6]$/.test(tag);
      if (isHeading) {
        const curLevel = parseInt(tag.slice(1), 10);
        if (curLevel <= level) break;
      }
      const clone = cursor.cloneNode(true) as Element;
      frag.appendChild(clone);
      cursor = cursor.nextElementSibling;
    }
    const wrap = document.createElement("div");
    wrap.appendChild(frag);
    out[id] = wrap.innerHTML;
    // hide the original section so the detail panel is the only place that
    // shows the content. the heading is kept for anchor stability.
    let hide: Element | null = heading.nextElementSibling;
    heading.classList.add("am-section-hidden");
    while (hide) {
      const tag = hide.tagName.toLowerCase();
      if (/^h[1-6]$/.test(tag)) {
        const curLevel = parseInt(tag.slice(1), 10);
        if (curLevel <= level) break;
      }
      hide.classList.add("am-section-hidden");
      hide = hide.nextElementSibling;
    }
  }
  return out;
}

function isTextInput(node: HTMLElement): boolean {
  const tag = node.tagName.toLowerCase();
  if (tag === "input" || tag === "textarea" || tag === "select") return true;
  if (node.isContentEditable) return true;
  return false;
}

function strokeDasharrayFor(kind: string): string {
  switch (kind) {
    case "response":
      return "8 6";
    case "internal":
      return "2 4";
    case "reject":
      return "0";
    default:
      return "0";
  }
}
