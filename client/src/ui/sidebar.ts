import type { Playback } from "../playback.js";
import type { StepDetails } from "../types.js";
import { buildControls } from "./controls.js";
import { buildDetailPanel } from "./detailPanel.js";
import { buildLegend } from "./legend.js";
import { buildStepList } from "./stepList.js";
import { buildTimeline } from "./timeline.js";

export interface SidebarHandle {
  /** right panel: detail + step list */
  rightPanel: HTMLElement;
  /** bottom bar: title, controls, legend, timeline */
  bottomBar: HTMLElement;
  update(): void;
}

export function buildSidebar(pb: Playback, details: StepDetails): SidebarHandle {
  // --- right panel ---
  const rightPanel = document.createElement("aside");
  rightPanel.className = "am-right-panel";

  const detail = buildDetailPanel(pb, details);
  const list = buildStepList(pb);

  rightPanel.appendChild(detail.root);
  rightPanel.appendChild(list.root);

  // --- bottom bar ---
  const bottomBar = document.createElement("div");
  bottomBar.className = "am-bottom-bar";

  // top row: title, controls, legend
  const barRow = document.createElement("div");
  barRow.className = "am-bar-row";

  const title = document.createElement("h2");
  title.className = "am-bar-title";
  title.textContent = pb.flow.title;
  if (pb.flow.description) {
    title.setAttribute("title", pb.flow.description);
  }

  const controls = buildControls(pb);
  const legend = buildLegend();

  barRow.appendChild(title);
  barRow.appendChild(controls.root);
  barRow.appendChild(legend.root);

  // timeline rail
  const timeline = buildTimeline(pb);

  bottomBar.appendChild(barRow);
  bottomBar.appendChild(timeline.root);

  function update() {
    controls.update();
    timeline.update();
    list.update();
    detail.update();
  }

  return { rightPanel, bottomBar, update };
}
