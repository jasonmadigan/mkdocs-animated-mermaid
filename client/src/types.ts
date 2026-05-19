// flow schema mirror of the python pydantic models.

export type StepKind = "request" | "response" | "internal" | "reject";

export interface Step {
  id: number;
  edge: string;
  title: string;
  summary: string;
  detailRef?: string;
  highlightNodes?: string[];
  stepMs?: number;
  kind?: StepKind;
}

export interface Flow {
  id: string;
  title: string;
  description?: string;
  defaultStepMs?: number;
  steps: Step[];
}

export interface BlockMeta {
  start_line: number;
  end_line: number;
  edge_ids: string[];
  node_ids: string[];
}

export interface Payload {
  flow: Flow;
  block?: BlockMeta;
  mermaidSource?: string;
}

export type PlaybackState = "idle" | "playing" | "paused";

export interface StepDetails {
  // step id -> innerHTML of the matching #step-{id} section
  [stepId: number]: string;
}
