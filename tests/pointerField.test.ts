import { describe, expect, it } from "vitest";
import {
  createPointerFieldState,
  releasePointerTarget,
  stepPointerField,
  updatePointerTarget,
} from "../src/features/interaction/pointerField";

describe("pointerField", () => {
  it("bounds normalized parallax within [-1, 1] and decays smoothly when released", () => {
    const state = createPointerFieldState();
    updatePointerTarget(state, 1000, 0, 500, 500);
    expect(state.targetParallaxX).toBe(1);
    expect(state.targetParallaxY).toBe(-1);

    const active = stepPointerField(state, 0.016);
    expect(active).toBe(true);
    expect(state.energy).toBeGreaterThan(0);

    releasePointerTarget(state);
    let settled = true;
    for (let i = 0; i < 120; i++) {
      settled = stepPointerField(state, 0.03);
    }
    expect(settled).toBe(false);
    expect(state.energy).toBe(0);
    expect(state.parallaxX).toBe(0);
    expect(state.parallaxY).toBe(0);
  });
});
