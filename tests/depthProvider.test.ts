import { describe, expect, it } from "vitest";
import { mapAiDepthToGrid, resolveDepthGrid } from "../src/features/depth/depthProvider";
import type { SampledGrid } from "../src/features/renderer/types";

function makeGrid(cols: number, rows: number): SampledGrid {
  const total = cols * rows;
  return {
    columns: cols,
    rows,
    cellW: 10,
    cellH: 16,
    width: cols * 10,
    height: rows * 16,
    pixels: new Uint8ClampedArray(total * 4),
    luminance: new Float32Array(total).fill(0.5),
    alpha: new Float32Array(total).fill(1),
  };
}

describe("depthProvider", () => {
  it("maps inferred AI depth onto grid and supports depth inversion", () => {
    const grid = makeGrid(2, 1);
    const inference = {
      width: 2,
      height: 1,
      data: new Float32Array([0.9, 0.1]),
    };

    const normal = mapAiDepthToGrid(grid, inference, 4, false);
    expect(normal.mode).toBe("ai");
    expect(normal.values[0]).toBeCloseTo(0.9, 4);
    expect(normal.bands[0]).toBe(3);
    expect(normal.bands[1]).toBe(0);

    const inverted = mapAiDepthToGrid(grid, inference, 4, true);
    expect(inverted.values[0]).toBeCloseTo(0.1, 4);
    expect(inverted.bands[0]).toBe(0);
    expect(inverted.bands[1]).toBe(3);
  });

  it("falls back cleanly to simulated depth when aiInference is missing", () => {
    const grid = makeGrid(3, 3);
    const resolved = resolveDepthGrid({
      sampled: grid,
      mode: "ai",
      bandCount: 4,
      invert: false,
      aiInference: null,
    });
    expect(resolved.mode).toBe("simulated");
    expect(resolved.values.length).toBe(9);
  });
});
