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

  const stepBadge = document.createElement("span");
  stepBadge.className = "am-detail-step";

  const titleEl = document.createElement("h3");
  titleEl.className = "am-detail-title";

  const summaryEl = document.createElement("p");
  summaryEl.className = "am-detail-summary";

  const body = document.createElement("div");
  body.className = "am-detail-body";

  header.appendChild(stepBadge);
  header.appendChild(titleEl);
  root.appendChild(header);
  root.appendChild(summaryEl);
  root.appendChild(body);

  function update() {
    const step = pb.currentStep();
    if (!step) {
      stepBadge.textContent = "";
      titleEl.textContent = "";
      summaryEl.textContent = "";
      body.innerHTML = "";
      return;
    }
    stepBadge.textContent = `Step ${step.id} / ${pb.totalSteps()}`;
    stepBadge.dataset.kind = step.kind ?? "request";
    titleEl.textContent = step.title;
    summaryEl.textContent = step.summary;
    const detail = details[step.id];
    body.innerHTML = detail ?? "";
  }

  update();
  return { root, update };
}
