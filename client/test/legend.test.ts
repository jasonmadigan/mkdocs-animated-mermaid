import { beforeEach, describe, expect, it } from "vitest";
import { buildLegend } from "../src/ui/legend.js";

beforeEach(() => {
  document.body.innerHTML = "";
});

describe("legend rendering", () => {
  it("returns a root element with am-legend class", () => {
    const { root } = buildLegend();
    expect(root.classList.contains("am-legend")).toBe(true);
  });

  it("renders four legend items", () => {
    const { root } = buildLegend();
    document.body.appendChild(root);
    const items = root.querySelectorAll(".am-legend-item");
    expect(items.length).toBe(4);
  });

  it("each item has a data-kind attribute", () => {
    const { root } = buildLegend();
    document.body.appendChild(root);
    const kinds = Array.from(root.querySelectorAll(".am-legend-item")).map(
      (el) => (el as HTMLElement).dataset.kind,
    );
    expect(kinds).toEqual(["request", "response", "internal", "reject"]);
  });

  it("each item contains an svg line sample", () => {
    const { root } = buildLegend();
    document.body.appendChild(root);
    const svgs = root.querySelectorAll(".am-legend-item svg");
    expect(svgs.length).toBe(4);
  });

  it("each item contains a text label", () => {
    const { root } = buildLegend();
    document.body.appendChild(root);
    const labels = root.querySelectorAll(".am-legend-label");
    expect(labels.length).toBe(4);
    expect(labels[0].textContent).toBe("request");
    expect(labels[1].textContent).toBe("response");
    expect(labels[2].textContent).toBe("internal");
    expect(labels[3].textContent).toBe("reject");
  });

  it("response line sample has a dashed stroke pattern", () => {
    const { root } = buildLegend();
    document.body.appendChild(root);
    const responseLine = root.querySelector(
      '.am-legend-item[data-kind="response"] line',
    ) as SVGLineElement | null;
    expect(responseLine).not.toBeNull();
    expect(responseLine!.getAttribute("stroke-dasharray")).toBe("8 6");
  });

  it("internal line sample has a dotted stroke pattern", () => {
    const { root } = buildLegend();
    document.body.appendChild(root);
    const internalLine = root.querySelector(
      '.am-legend-item[data-kind="internal"] line',
    ) as SVGLineElement | null;
    expect(internalLine).not.toBeNull();
    expect(internalLine!.getAttribute("stroke-dasharray")).toBe("2 4");
  });

  it("request line sample has no dash pattern (solid)", () => {
    const { root } = buildLegend();
    document.body.appendChild(root);
    const requestLine = root.querySelector(
      '.am-legend-item[data-kind="request"] line',
    ) as SVGLineElement | null;
    expect(requestLine).not.toBeNull();
    expect(requestLine!.getAttribute("stroke-dasharray")).toBeNull();
  });

  it("reject line sample has no dash pattern (solid)", () => {
    const { root } = buildLegend();
    document.body.appendChild(root);
    const rejectLine = root.querySelector(
      '.am-legend-item[data-kind="reject"] line',
    ) as SVGLineElement | null;
    expect(rejectLine).not.toBeNull();
    expect(rejectLine!.getAttribute("stroke-dasharray")).toBeNull();
  });

  it("line samples use currentColor for stroke", () => {
    const { root } = buildLegend();
    document.body.appendChild(root);
    const lines = root.querySelectorAll(".am-legend-item line");
    for (const line of lines) {
      expect(line.getAttribute("stroke")).toBe("currentColor");
    }
  });

  it("root uses a nav element for semantics", () => {
    const { root } = buildLegend();
    expect(root.tagName.toLowerCase()).toBe("nav");
  });

  it("root has an accessible label", () => {
    const { root } = buildLegend();
    expect(root.getAttribute("aria-label")).toBe("Edge type legend");
  });
});
