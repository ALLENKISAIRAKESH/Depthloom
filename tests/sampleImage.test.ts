import { describe, expect, it } from "vitest";
import { computeGridMetrics, computeSourcePlacement } from "../src/features/renderer/sampleImage";

describe("sampleImage geometry", () => {
  it("computes grid rows and cell metrics cleanly", () => {
    const metrics = computeGridMetrics(1200, 800, 120, 0.6);
    expect(metrics.columns).toBe(120);
    expect(metrics.cellW).toBeCloseTo(10, 5);
    expect(metrics.cellH).toBeCloseTo(16.6667, 3);
    expect(metrics.rows).toBe(48);
  });

  it("preserves full subject inside destination in contain mode", () => {
    // Portrait image inside landscape grid
    const placement = computeSourcePlacement(600, 1200, 100, 50, "contain", 0.6);
    expect(placement.sx).toBe(0);
    expect(placement.sy).toBe(0);
    expect(placement.sw).toBe(600);
    expect(placement.sh).toBe(1200);
    expect(placement.dw).toBeLessThan(100);
    expect(placement.dh).toBeCloseTo(50, 5);
  });

  it("fills destination grid in cover mode", () => {
    const placement = computeSourcePlacement(1600, 900, 100, 60, "cover", 0.6);
    expect(placement.dx).toBe(0);
    expect(placement.dy).toBe(0);
    expect(placement.dw).toBe(100);
    expect(placement.dh).toBe(60);
  });
});
