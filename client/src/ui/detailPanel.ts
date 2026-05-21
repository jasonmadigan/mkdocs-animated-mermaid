import type { Playback } from "../playback.js";
import type { StepDetails } from "../types.js";

export interface DetailPanelHandle {
  root: HTMLElement;
  update(): void;
}

export function buildDetailPanel(pb: Playback, details: StepDetails): DetailPanelHandle {
  const root = document.createElement("aside");
  root.className = "am-detail";

  const header = document.createElement("div");
  header.className = "am-detail-header";

  const titleEl = document.createElement("h3");
  titleEl.className = "am-detail-title";

  // progress dot row replaces the "Step X / N" badge
  const dotsRow = document.createElement("div");
  dotsRow.className = "am-detail-dots";
  dotsRow.setAttribute("role", "group");
  dotsRow.setAttribute("aria-label", "Step progress");

  const dots: HTMLElement[] = [];
  pb.flow.steps.forEach((step, idx) => {
    const dot = document.createElement("span");
    dot.className = "am-detail-dot";
    dot.dataset.idx = String(idx);
    dot.dataset.kind = step.kind ?? "request";
    dot.setAttribute("role", "button");
    dot.setAttribute("tabindex", "0");
    dot.setAttribute("aria-label", `Step ${step.id}: ${step.title}`);
    dot.addEventListener("click", () => pb.jump(idx));
    dot.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        pb.jump(idx);
      }
    });
    dotsRow.appendChild(dot);
    dots.push(dot);
  });

  const summaryEl = document.createElement("p");
  summaryEl.className = "am-detail-summary";

  const body = document.createElement("div");
  body.className = "am-detail-body";

  header.appendChild(titleEl);
  header.appendChild(dotsRow);
  root.appendChild(header);
  root.appendChild(summaryEl);
  root.appendChild(body);

  function update() {
    const step = pb.currentStep();
    if (!step) {
      titleEl.textContent = "";
      summaryEl.textContent = "";
      body.innerHTML = "";
      dots.forEach((d) => {
        d.classList.remove("is-past", "is-active");
      });
      return;
    }
    titleEl.textContent = step.title;
    summaryEl.textContent = step.summary;
    const detail = details[step.id];
    body.innerHTML = detail ?? "";

    // update dot states
    dots.forEach((d, i) => {
      d.classList.toggle("is-past", i < pb.index);
      d.classList.toggle("is-active", i === pb.index);
    });
  }

  update();
  return { root, update };
}
