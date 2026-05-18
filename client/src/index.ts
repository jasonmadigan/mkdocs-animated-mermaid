import "./styles.css";
import { Controller } from "./controller.js";
import type { Payload } from "./types.js";

const HOST_SELECTOR = ".animated-mermaid-host";
const SCRIPT_SELECTOR = "script[type='application/json'][data-animated-mermaid-flow]";

function start(): void {
  const hosts = document.querySelectorAll<HTMLElement>(HOST_SELECTOR);
  hosts.forEach((host) => boot(host));
}

function boot(host: HTMLElement): void {
  const payload = readPayload(host);
  if (!payload) {
    console.warn("[animated-mermaid] missing payload for host", host);
    return;
  }
  const existing = host.querySelector<SVGSVGElement>("svg");
  if (existing) {
    instantiate(host, existing, payload);
    return;
  }
  const obs = new MutationObserver(() => {
    const svg = host.querySelector<SVGSVGElement>("svg");
    if (svg) {
      obs.disconnect();
      instantiate(host, svg, payload);
    }
  });
  obs.observe(host, { childList: true, subtree: true });
  // also give mermaid a small grace window for late renders.
  window.setTimeout(() => {
    const svg = host.querySelector<SVGSVGElement>("svg");
    if (svg) {
      obs.disconnect();
      instantiate(host, svg, payload);
    }
  }, 5000);
}

function instantiate(host: HTMLElement, svg: SVGSVGElement, payload: Payload): void {
  try {
    new Controller(host, svg, payload);
    console.log(`[animated-mermaid] flow loaded: ${payload.flow.id}`);
  } catch (err) {
    console.error("[animated-mermaid] controller failed", err);
  }
}

function readPayload(host: HTMLElement): Payload | null {
  const script = host.querySelector<HTMLScriptElement>(SCRIPT_SELECTOR);
  if (!script) return null;
  try {
    return JSON.parse(script.textContent ?? "{}") as Payload;
  } catch (err) {
    console.error("[animated-mermaid] invalid json payload", err);
    return null;
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", start);
} else {
  start();
}
