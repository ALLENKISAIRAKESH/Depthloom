import { describe, expect, it } from "vitest";
import { computeDepthGrid, quantizeDepthBand } from "../src/features/renderer/depthField";
import type { SampledGrid } from "../src/features/renderer/types";

function makeSampledGrid(cols: number, rows: number, lumValue: number): SampledGrid {
  const total = cols * rows;
  const pixels = new Uint8ClampedArray(total * 4);
  const luminance = new Float32Array(total).fill(lumValue);
  const alpha = new Float32Array(total).fill(1);
  return {
    columns: cols,
    rows,
    cellW: 10,
    cellH: 16,
    width: cols * 10,
    height: rows * 16,
    pixels,
    luminance,
    alpha,
  };
}

describe("depthField", () => {
  it("quantizes depth values into bounded band indices", () => {
    expect(quantizeDepthBand(0, 4)).toBe(0);
    expect(quantizeDepthBand(0.49, 4)).toBe(1);
    expect(quantizeDepthBand(1, 4)).toBe(3);
  });

  it("returns flat zero field when depth mode is off", () => {
    const grid = makeSampledGrid(4, 4, 0.8);
    const depth = computeDepthGrid(grid, { mode: "off", bandCount: 4, invert: false });
    expect(depth.mode).toBe("off");
    expect(depth.bandCount).toBe(1);
    expect(depth.values[0]).toBe(0);
  });

  it("reads and optionally inverts a custom grayscale depth map", () => {
    const grid = makeSampledGrid(2, 1, 0.5);
    const customPixels = new Uint8ClampedArray([
      255, 255, 255, 255, // near
      0, 0, 0, 255, // far
    ]);

    const normal = computeDepthGrid(grid, {
      mode: "custom",
      bandCount: 4,
      invert: false,
      customPixels,
    });
    expect(normal.mode).toBe("custom");
    expect(normal.values[0]).toBeCloseTo(1, 4);
    expect(normal.values[1]).toBeCloseTo(0, 4);
    expect(normal.bands[0]).toBe(3);
    expect(normal.bands[1]).toBe(0);

    const inverted = computeDepthGrid(grid, {
      mode: "custom",
      bandCount: 4,
      invert: true,
      customPixels,
    });
    expect(inverted.values[0]).toBeCloseTo(0, 4);
    expect(inverted.values[1]).toBeCloseTo(1, 4);
  });
});
