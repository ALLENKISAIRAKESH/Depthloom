import { describe, expect, it } from "vitest";
import { computeMotionCentroid } from "../src/features/camera/cameraParallax";

describe("cameraParallax", () => {
  it("tracks bright/active side within [-1, 1] bounds", () => {
    // 4x1 frame: bright pixel on left edge (x=0), dark elsewhere
    const rgba = new Uint8ClampedArray([
      255, 255, 255, 255,
      0, 0, 0, 255,
      0, 0, 0, 255,
      0, 0, 0, 255,
    ]);
    const prev = new Float32Array(4).fill(0);
    const { vector, nextLuma } = computeMotionCentroid(rgba, prev, 4, 1);

    expect(nextLuma[0]).toBeCloseTo(1, 4);
    expect(vector.x).toBeGreaterThan(0); // mirrored left -> positive
    expect(vector.x).toBeLessThanOrEqual(1);
    expect(vector.y).toBeGreaterThanOrEqual(-1);
    expect(vector.y).toBeLessThanOrEqual(1);
  });
});
