import type { Flow, PlaybackState } from "./types.js";

// playback state machine. owns step index, isPlaying, speed, looping.
// notifies a single listener on every state change. ticking is scheduled by
// the consumer (the controller), not the machine, because the duration of
// each step depends on the rendered svg.

export type Listener = (m: Playback) => void;

const SPEED_CYCLE = [1, 1.5, 2] as const;

export class Playback {
  readonly flow: Flow;
  state: PlaybackState = "idle";
  index = 0;
  speed: 1 | 1.5 | 2 = 1;
  looping = false;
  // monotonic id incremented on each step transition to cancel stale timers.
  generation = 0;

  private listeners = new Set<Listener>();

  constructor(flow: Flow) {
    this.flow = flow;
  }

  onChange(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  currentStep() {
    return this.flow.steps[this.index];
  }

  totalSteps() {
    return this.flow.steps.length;
  }

  defaultStepMs(): number {
    return this.flow.defaultStepMs ?? 2500;
  }

  stepMsFor(idx: number): number {
    const s = this.flow.steps[idx];
    const base = s?.stepMs ?? this.defaultStepMs();
    return Math.max(50, Math.round(base / this.speed));
  }

  play(): void {
    if (this.state === "playing") return;
    if (this.index >= this.totalSteps()) {
      this.index = 0;
    }
    this.state = "playing";
    this.bump();
    this.emit();
  }

  pause(): void {
    if (this.state !== "playing") return;
    this.state = "paused";
    this.bump();
    this.emit();
  }

  toggle(): void {
    if (this.state === "playing") {
      this.pause();
    } else {
      this.play();
    }
  }

  restart(): void {
    this.index = 0;
    this.state = "idle";
    this.bump();
    this.emit();
  }

  next(autoTick = false): void {
    const last = this.totalSteps() - 1;
    if (this.index < last) {
      this.index += 1;
      this.bump();
      this.emit();
      return;
    }
    // at the end. either loop, or transition to idle.
    if (this.looping) {
      this.index = 0;
      this.bump();
      this.emit();
      return;
    }
    if (autoTick) {
      this.state = "idle";
      this.bump();
      this.emit();
    }
  }

  prev(): void {
    if (this.index === 0) return;
    this.index -= 1;
    this.bump();
    this.emit();
  }

  jump(idx: number): void {
    if (idx < 0 || idx >= this.totalSteps()) return;
    this.index = idx;
    // jumping pauses if currently playing.
    if (this.state === "playing") {
      this.state = "paused";
    }
    this.bump();
    this.emit();
  }

  cycleSpeed(): void {
    const i = SPEED_CYCLE.indexOf(this.speed);
    this.speed = SPEED_CYCLE[(i + 1) % SPEED_CYCLE.length] as 1 | 1.5 | 2;
    this.bump();
    this.emit();
  }

  toggleLoop(): void {
    this.looping = !this.looping;
    this.emit();
  }

  private bump() {
    this.generation += 1;
  }

  private emit() {
    for (const fn of this.listeners) fn(this);
  }
}
