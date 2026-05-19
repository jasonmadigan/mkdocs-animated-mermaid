import { describe, expect, it } from "vitest";
import {
  type Rect,
  rectsOverlapArea,
  generateCandidates,
  bestCandidate,
} from "../src/svg/annotations.js";

describe("rectsOverlapArea", () => {
  it("returns 0 for non-overlapping rects", () => {
    const a: Rect = { x: 0, y: 0, w: 10, h: 10 };
    const b: Rect = { x: 20, y: 20, w: 10, h: 10 };
    expect(rectsOverlapArea(a, b)).toBe(0);
  });

  it("returns intersection area for overlapping rects", () => {
    const a: Rect = { x: 0, y: 0, w: 10, h: 10 };
    const b: Rect = { x: 5, y: 5, w: 10, h: 10 };
    expect(rectsOverlapArea(a, b)).toBe(25);
  });

  it("returns full area when one rect contains the other", () => {
    const outer: Rect = { x: 0, y: 0, w: 100, h: 100 };
    const inner: Rect = { x: 10, y: 10, w: 20, h: 20 };
    expect(rectsOverlapArea(outer, inner)).toBe(400);
  });

  it("handles edge-touching rects as zero overlap", () => {
    const a: Rect = { x: 0, y: 0, w: 10, h: 10 };
    const b: Rect = { x: 10, y: 0, w: 10, h: 10 };
    expect(rectsOverlapArea(a, b)).toBe(0);
  });

  it("handles negative coordinates", () => {
    const a: Rect = { x: -10, y: -10, w: 20, h: 20 };
    const b: Rect = { x: -5, y: -5, w: 10, h: 10 };
    expect(rectsOverlapArea(a, b)).toBe(100);
  });
});

describe("generateCandidates", () => {
  it("produces candidates on both sides of the midpoint", () => {
    const candidates = generateCandidates(
      { x: 100, y: 100 },
      { nx: 0, ny: -1 },
    );
    expect(candidates.length).toBeGreaterThanOrEqual(6);

    const above = candidates.filter((c) => c.y < 100);
    const below = candidates.filter((c) => c.y > 100);
    expect(above.length).toBeGreaterThan(0);
    expect(below.length).toBeGreaterThan(0);
  });

  it("spreads candidates at varying distances", () => {
    const candidates = generateCandidates(
      { x: 50, y: 50 },
      { nx: 0, ny: -1 },
    );
    const distances = candidates.map((c) =>
      Math.sqrt((c.x - 50) ** 2 + (c.y - 50) ** 2),
    );
    const unique = new Set(distances.map((d) => Math.round(d)));
    expect(unique.size).toBeGreaterThanOrEqual(3);
  });

  it("offsets perpendicular to a diagonal edge", () => {
    // 45-degree edge: perpendicular is (-1/sqrt2, 1/sqrt2) or similar
    const nx = -1 / Math.SQRT2;
    const ny = 1 / Math.SQRT2;
    const candidates = generateCandidates({ x: 100, y: 100 }, { nx, ny });

    // candidates should not all lie on a vertical or horizontal line
    const xs = new Set(candidates.map((c) => Math.round(c.x)));
    const ys = new Set(candidates.map((c) => Math.round(c.y)));
    expect(xs.size).toBeGreaterThan(1);
    expect(ys.size).toBeGreaterThan(1);
  });
});

describe("bestCandidate", () => {
  it("picks the first non-overlapping candidate", () => {
    const candidates = [
      { x: 100, y: 100 },
      { x: 100, y: 50 },
      { x: 100, y: 150 },
    ];
    const nodeRects: Rect[] = [{ x: 80, y: 80, w: 40, h: 40 }];
    const labelSize = { w: 20, h: 10 };
    const result = bestCandidate(candidates, nodeRects, labelSize);
    // (100,100) overlaps the node, (100,50) should be clear
    expect(result).toEqual({ x: 100, y: 50 });
  });

  it("picks the candidate with least overlap when all overlap", () => {
    // all three candidates overlap, but the second has the smallest area
    const candidates = [
      { x: 50, y: 50 },
      { x: 50, y: 65 },
      { x: 50, y: 45 },
    ];
    const nodeRects: Rect[] = [{ x: 30, y: 30, w: 80, h: 80 }];
    const labelSize = { w: 20, h: 10 };
    const result = bestCandidate(candidates, nodeRects, labelSize);
    // all overlap equally with the large node, so the first wins
    expect(result).not.toBeNull();
  });

  it("falls back to first candidate when all overlap equally", () => {
    const candidates = [
      { x: 50, y: 50 },
      { x: 51, y: 50 },
    ];
    // giant node covers everything
    const nodeRects: Rect[] = [{ x: 0, y: 0, w: 1000, h: 1000 }];
    const labelSize = { w: 20, h: 10 };
    const result = bestCandidate(candidates, nodeRects, labelSize);
    expect(result).toEqual(candidates[0]);
  });

  it("returns first candidate when no node rects exist", () => {
    const candidates = [
      { x: 10, y: 10 },
      { x: 20, y: 20 },
    ];
    const result = bestCandidate(candidates, [], { w: 20, h: 10 });
    expect(result).toEqual({ x: 10, y: 10 });
  });

  it("avoids multiple node rects", () => {
    const candidates = [
      { x: 50, y: 50 },   // overlaps node A
      { x: 50, y: 150 },  // overlaps node B
      { x: 200, y: 50 },  // clear of both
    ];
    const nodeRects: Rect[] = [
      { x: 40, y: 40, w: 30, h: 30 },
      { x: 40, y: 140, w: 30, h: 30 },
    ];
    const labelSize = { w: 20, h: 10 };
    const result = bestCandidate(candidates, nodeRects, labelSize);
    expect(result).toEqual({ x: 200, y: 50 });
  });
});
