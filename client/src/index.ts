import "./styles.css";
import { Controller } from "./controller.js";
import type { Payload } from "./types.js";

declare const mermaid: {
  initialize: (config: Record<string, unknown>) => void;
  run: (opts: { nodes: HTMLElement[] }) => Promise<void>;
};

const HOST_SELECTOR = ".animated-mermaid-host";
const SCRIPT_SELECTOR = "script[type='application/json'][data-animated-mermaid-flow]";

const MERMAID_CDN = "https://unpkg.com/mermaid@11/dist/mermaid.min.js";

let mermaidReady: Promise<typeof mermaid> | null = null;

function ensureMermaid(): Promise<typeof mermaid> {
  if (mermaidReady) return mermaidReady;
  mermaidReady = (async () => {
    // already loaded (e.g. material loaded it for non-animated diagrams)
    if (typeof mermaid !== "undefined") return mermaid;

    // wait briefly in case material is loading it right now
    const found = await poll(() => typeof mermaid !== "undefined", 50, 20);
    if (found) return mermaid;

    // material won't load it (no pre.mermaid to trigger); load from cdn
    await new Promise<void>((resolve, reject) => {
      const el = document.createElement("script");
      el.src = MERMAID_CDN;
      el.onload = () => resolve();
      el.onerror = () => reject(new Error("failed to load mermaid from cdn"));
      document.head.appendChild(el);
    });

    // wait for the global to be defined after script execution
    const ready = await poll(() => typeof mermaid !== "undefined", 50, 60);
    if (!ready) throw new Error("mermaid script loaded but global not defined");

    return mermaid;
  })();
  return mermaidReady;
}

function poll(check: () => boolean, intervalMs: number, maxAttempts: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (check()) { resolve(true); return; }
    let n = 0;
    const id = setInterval(() => {
      n++;
      if (check()) { clearInterval(id); resolve(true); }
      else if (n >= maxAttempts) { clearInterval(id); resolve(false); }
    }, intervalMs);
  });
}

function start(): void {
  const hosts = document.querySelectorAll<HTMLElement>(HOST_SELECTOR);
  hosts.forEach((host) => boot(host));
}

async function boot(host: HTMLElement): Promise<void> {
  const payload = readPayload(host);
  if (!payload) {
    console.warn("[animated-mermaid] missing payload for host", host);
    return;
  }
  if (!payload.mermaidSource) {
    console.warn("[animated-mermaid] no mermaid source in payload for", host);
    return;
  }

  let mm: typeof mermaid;
  try {
    mm = await ensureMermaid();
  } catch (err) {
    console.error("[animated-mermaid] mermaid.js not available:", err);
    return;
  }

  // render the diagram ourselves so we own the svg (no closed shadow dom)
  const container = host.querySelector<HTMLElement>(".mermaid-placeholder");
  if (!container) {
    console.warn("[animated-mermaid] no placeholder found in host", host);
    return;
  }
  container.classList.add("mermaid");
  container.textContent = payload.mermaidSource;

  try {
    mm.initialize({ startOnLoad: false });
    await mm.run({ nodes: [container] });
  } catch (err) {
    console.error("[animated-mermaid] mermaid render failed", err);
    return;
  }

  const svg = container.querySelector<SVGSVGElement>("svg");
  if (svg) {
    // mermaid caps the svg at its viewBox width via inline max-width.
    // replace with a larger cap so the diagram fills more of the area.
    svg.style.maxWidth = "min(100%, 800px)";
    instantiate(host, svg, payload);
  } else {
    console.warn("[animated-mermaid] mermaid rendered but no svg found");
  }
}

function instantiate(host: HTMLElement, svg: SVGSVGElement, payload: Payload): void {
  try {
    new Controller(host, svg, payload);
    host.classList.add("is-ready");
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
