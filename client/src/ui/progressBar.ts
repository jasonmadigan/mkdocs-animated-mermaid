import type { Playback } from "../playback.js";

export interface ProgressBarHandle {
  root: HTMLElement;
  update(): void;
}

export function buildProgressBar(pb: Playback): ProgressBarHandle {
  const root = document.createElement("div");
  root.className = "am-progress";
  root.setAttribute("role", "progressbar");
  root.setAttribute("aria-valuemin", "1");
  root.setAttribute("aria-valuemax", String(pb.totalSteps()));

  const segs: HTMLElement[] = [];

  pb.flow.steps.forEach((step) => {
    const seg = document.createElement("div");
    seg.className = "am-progress-seg";
    seg.dataset.kind = step.kind ?? "request";
    root.appendChild(seg);
    segs.push(seg);
  });

  function update() {
    const idx = pb.index;
    const step = pb.currentStep();
    root.setAttribute("aria-valuenow", String(step?.id ?? 1));
    root.setAttribute("aria-valuetext", `Step ${idx + 1} of ${pb.totalSteps()}`);

    segs.forEach((seg, i) => {
      seg.classList.toggle("is-past", i < idx);
      seg.classList.toggle("is-active", i === idx);
      seg.classList.toggle("is-future", i > idx);
    });
  }

  update();
  return { root, update };
}
