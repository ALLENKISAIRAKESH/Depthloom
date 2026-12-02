import { describe, expect, it } from "vitest";
import { buildExportFilename, computeExportDimensions, MAX_EXPORT_SIDE } from "../src/features/renderer/exportPng";

describe("exportPng helpers", () => {
  it("scales stage dimensions and enforces maximum export side", () => {
    expect(computeExportDimensions(900, 600, 2)).toEqual({ width: 1800, height: 1200 });
    const clamped = computeExportDimensions(2500, 1500, 3);
    expect(clamped.width).toBe(MAX_EXPORT_SIDE);
    expect(clamped.height).toBeLessThanOrEqual(MAX_EXPORT_SIDE);
  });

  it("sanitizes filenames for PNG download", () => {
    expect(buildExportFilename("portrait final.jpg")).toBe("portrait-final-artwork.png");
    expect(buildExportFilename("../weird?name!.png")).toBe("weird-name-artwork.png");
  });
});
