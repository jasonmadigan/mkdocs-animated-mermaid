import type { Playback } from "../playback.js";

export interface ControlsHandle {
  root: HTMLElement;
  update(): void;
}

// svg icons at 16x16. kept inline to avoid external asset dependencies.
const ICON_PLAY = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M4 2.5v11l9-5.5z"/></svg>`;
const ICON_PAUSE = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><rect x="3" y="2" width="3.5" height="12" rx="0.5"/><rect x="9.5" y="2" width="3.5" height="12" rx="0.5"/></svg>`;
const ICON_RESTART = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v4h4"/><path d="M3 7a5.5 5.5 0 1 1 1 4"/></svg>`;
const ICON_PREV = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><rect x="3" y="3" width="2" height="10" rx="0.5"/><path d="M13 3v10L6.5 8z"/></svg>`;
const ICON_NEXT = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><rect x="11" y="3" width="2" height="10" rx="0.5"/><path d="M3 3v10l6.5-5z"/></svg>`;
const ICON_LOOP = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M13 6a5 5 0 0 0-9-1"/><path d="M3 10a5 5 0 0 0 9 1"/><polyline points="13 2 13 6 9 6"/><polyline points="3 14 3 10 7 10"/></svg>`;

export function buildControls(pb: Playback): ControlsHandle {
  const root = el("div", "am-controls");

  const playBtn = iconButton("am-play am-btn-primary", "Play (Space)", ICON_PLAY);
  const restartBtn = iconButton("am-restart am-btn-ghost", "Restart (R)", ICON_RESTART);
  const prevBtn = iconButton("am-prev am-btn-ghost", "Previous (Left arrow)", ICON_PREV);
  const nextBtn = iconButton("am-next am-btn-ghost", "Next (Right arrow)", ICON_NEXT);
  const speedBtn = textButton("am-speed am-btn-toggle", "Speed", "1x");
  const loopBtn = iconButton("am-loop am-btn-toggle", "Loop (L)", ICON_LOOP);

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
    const playing = pb.state === "playing";
    playBtn.innerHTML = playing ? ICON_PAUSE : ICON_PLAY;
    const playLabel = playing ? "Pause (Space)" : "Play (Space)";
    playBtn.setAttribute("aria-label", playLabel);
    playBtn.setAttribute("title", playLabel);
    playBtn.setAttribute("aria-pressed", playing ? "true" : "false");
    speedBtn.textContent = `${pb.speed}x`;
    speedBtn.classList.toggle("is-on", pb.speed !== 1);
    loopBtn.classList.toggle("is-on", pb.looping);
    loopBtn.setAttribute("aria-pressed", pb.looping ? "true" : "false");
    prevBtn.disabled = pb.index <= 0;
    nextBtn.disabled = pb.index >= pb.totalSteps() - 1 && !pb.looping;
  }

  update();
  return { root, update };
}

function iconButton(cls: string, label: string, svgMarkup: string): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = `am-btn ${cls}`;
  b.setAttribute("aria-label", label);
  b.setAttribute("title", label);
  b.innerHTML = svgMarkup;
  return b;
}

function textButton(cls: string, label: string, text: string): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = `am-btn ${cls}`;
  b.setAttribute("aria-label", label);
  b.textContent = text;
  return b;
}

function el(tag: string, cls: string): HTMLElement {
  const e = document.createElement(tag);
  e.className = cls;
  return e;
}
