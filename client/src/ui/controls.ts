import type { Playback } from "../playback.js";

export interface ControlsHandle {
  root: HTMLElement;
  update(): void;
}

export function buildControls(pb: Playback): ControlsHandle {
  const root = el("div", "am-controls");

  const playBtn = button("am-play", "Play");
  const restartBtn = button("am-restart", "Restart");
  const prevBtn = button("am-prev", "Previous");
  const nextBtn = button("am-next", "Next");
  const speedBtn = button("am-speed", "1x");
  const loopBtn = button("am-loop", "Loop");

  root.appendChild(restartBtn);
  root.appendChild(prevBtn);
  root.appendChild(playBtn);
  root.appendChild(nextBtn);
  root.appendChild(speedBtn);
  root.appendChild(loopBtn);

  playBtn.addEventListener("click", () => pb.toggle());
  restartBtn.addEventListener("click", () => pb.restart());
  prevBtn.addEventListener("click", () => pb.prev());
  nextBtn.addEventListener("click", () => pb.next(false));
  speedBtn.addEventListener("click", () => pb.cycleSpeed());
  loopBtn.addEventListener("click", () => pb.toggleLoop());

  function update() {
    playBtn.textContent = pb.state === "playing" ? "Pause" : "Play";
    playBtn.setAttribute("aria-pressed", pb.state === "playing" ? "true" : "false");
    speedBtn.textContent = `${pb.speed}x`;
    loopBtn.classList.toggle("is-on", pb.looping);
    loopBtn.setAttribute("aria-pressed", pb.looping ? "true" : "false");
    prevBtn.disabled = pb.index <= 0;
    nextBtn.disabled = pb.index >= pb.totalSteps() - 1 && !pb.looping;
  }

  update();
  return { root, update };
}

function button(cls: string, label: string): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = `am-btn ${cls}`;
  b.textContent = label;
  return b;
}

function el(tag: string, cls: string): HTMLElement {
  const e = document.createElement(tag);
  e.className = cls;
  return e;
}
