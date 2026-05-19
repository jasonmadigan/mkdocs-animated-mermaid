import type { Playback } from "../playback.js";

export interface StepListHandle {
  root: HTMLElement;
  update(): void;
}

const SCROLL_BOTTOM_THRESHOLD = 4;

export function buildStepList(pb: Playback): StepListHandle {
  const root = document.createElement("ol");
  root.className = "am-steplist";
  root.setAttribute("role", "list");

  const items: HTMLLIElement[] = [];

  pb.flow.steps.forEach((step, idx) => {
    const li = document.createElement("li");
    li.className = "am-step";
    li.dataset.idx = String(idx);
    li.dataset.kind = step.kind ?? "request";

    const num = document.createElement("span");
    num.className = "am-step-num";
    num.textContent = String(step.id);

    const title = document.createElement("span");
    title.className = "am-step-title";
    title.textContent = step.title;

    li.appendChild(num);
    li.appendChild(title);
    li.addEventListener("click", () => pb.jump(idx));
    li.setAttribute("role", "button");
    li.setAttribute("tabindex", "0");
    li.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        pb.jump(idx);
      }
    });

    root.appendChild(li);
    items.push(li);
  });

  function refreshScrollAffordance() {
    const overflows = root.scrollHeight > root.clientHeight;
    const atBottom =
      root.scrollHeight - root.scrollTop - root.clientHeight < SCROLL_BOTTOM_THRESHOLD;
    root.classList.toggle("is-scrollable", overflows && !atBottom);
  }

  root.addEventListener("scroll", refreshScrollAffordance, { passive: true });

  function update() {
    items.forEach((li, idx) => {
      li.classList.toggle("is-active", idx === pb.index);
      li.classList.toggle("is-past", idx < pb.index);
      li.classList.toggle("is-visited", idx < pb.index);
    });
    refreshScrollAffordance();
  }

  update();
  return { root, update };
}
