import { describe, expect, it } from "vitest";
import { adjustLuminance, rgbToLuminance } from "../src/features/renderer/luminance";

describe("luminance", () => {
  it("computes perceptual luminance for primary colors and extremes", () => {
    expect(rgbToLuminance(0, 0, 0)).toBe(0);
    expect(rgbToLuminance(255, 255, 255)).toBeCloseTo(1, 5);
    expect(rgbToLuminance(0, 255, 0)).toBeCloseTo(0.7152, 4);
    expect(rgbToLuminance(255, 0, 0)).toBeCloseTo(0.2126, 4);
    expect(rgbToLuminance(0, 0, 255)).toBeCloseTo(0.0722, 4);
  });

  it("clamps brightness and contrast within [0, 1] and handles inversion", () => {
    expect(adjustLuminance(0.5, 1, 0, false)).toBeCloseTo(0.5, 5);
    expect(adjustLuminance(0.9, 2, 0.3, false)).toBe(1);
    expect(adjustLuminance(0.1, 2, -0.3, false)).toBe(0);
    expect(adjustLuminance(0.25, 1, 0, true)).toBeCloseTo(0.75, 5);
  });
});
