import type { Playback } from "../playback.js";
import type { StepDetails } from "../types.js";
import { buildControls } from "./controls.js";
import { buildDetailPanel } from "./detailPanel.js";
import { buildLegend } from "./legend.js";
import { buildProgressBar } from "./progressBar.js";
import { buildStepList } from "./stepList.js";

export interface SidebarHandle {
  root: HTMLElement;
  update(): void;
}

export function buildSidebar(pb: Playback, details: StepDetails): SidebarHandle {
  const root = document.createElement("aside");
  root.className = "am-sidebar";

  const header = document.createElement("header");
  header.className = "am-sidebar-header";
  const title = document.createElement("h2");
  title.className = "am-sidebar-title";
  title.textContent = pb.flow.title;
  header.appendChild(title);
  if (pb.flow.description) {
    const desc = document.createElement("p");
    desc.className = "am-sidebar-desc";
    desc.textContent = pb.flow.description;
    header.appendChild(desc);
  }

  const controls = buildControls(pb);
  const progress = buildProgressBar(pb);
  const list = buildStepList(pb);
  const detail = buildDetailPanel(pb, details);
  const legend = buildLegend();

  root.appendChild(header);
  root.appendChild(controls.root);
  root.appendChild(progress.root);
  root.appendChild(list.root);
  root.appendChild(detail.root);
  root.appendChild(legend.root);

  function update() {
    controls.update();
    progress.update();
    list.update();
    detail.update();
  }

  return { root, update };
}
