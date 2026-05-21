import type { Playback } from "../playback.js";

export interface TimelineHandle {
  root: HTMLElement;
  update(): void;
}

export function buildTimeline(pb: Playback): TimelineHandle {
  const root = document.createElement("div");
  root.className = "am-timeline-rail";
  root.setAttribute("role", "slider");
  root.setAttribute("aria-label", "Step timeline");
  root.setAttribute("aria-valuemin", "1");
  root.setAttribute("aria-valuemax", String(pb.totalSteps()));

  const track = document.createElement("div");
  track.className = "am-timeline-track";
  root.appendChild(track);

  const nodes: HTMLElement[] = [];

  pb.flow.steps.forEach((step, idx) => {
    const node = document.createElement("div");
    node.className = "am-timeline-node";
    node.dataset.idx = String(idx);
    node.dataset.kind = step.kind ?? "request";

    const dot = document.createElement("div");
    dot.className = "am-timeline-dot";

    const num = document.createElement("span");
    num.className = "am-timeline-num";
    num.textContent = String(step.id);

    node.appendChild(dot);
    node.appendChild(num);

    node.addEventListener("click", () => pb.jump(idx));
    node.setAttribute("role", "button");
    node.setAttribute("tabindex", "0");
    node.setAttribute("aria-label", `Step ${step.id}: ${step.title}`);
    node.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        pb.jump(idx);
      }
    });

    root.appendChild(node);
    nodes.push(node);
  });

  function update() {
    const idx = pb.index;
    const step = pb.currentStep();
    root.setAttribute("aria-valuenow", String(step?.id ?? 1));
    root.setAttribute("aria-valuetext", `Step ${idx + 1} of ${pb.totalSteps()}`);

    nodes.forEach((node, i) => {
      node.classList.toggle("is-past", i < idx);
      node.classList.toggle("is-active", i === idx);
    });
  }

  update();
  return { root, update };
}
