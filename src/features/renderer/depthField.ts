import { rgbToLuminance } from "./luminance";
import type { DepthGrid, DepthMode, SampledGrid } from "./types";

export interface DepthComputeOptions {
  mode: DepthMode;
  bandCount: number;
  invert: boolean;
  /** Optional sampled RGBA pixels matching sampled.columns x sampled.rows for custom depth map. */
  customPixels?: Uint8ClampedArray | null;
}

/**
 * Quantize a normalized depth value [0..1] into discrete band index [0..bandCount - 1].
 */
export function quantizeDepthBand(depth: number, bandCount: number): number {
  const safeBands = Math.max(1, Math.round(bandCount));
  const clamped = Math.min(1, Math.max(0, depth));
  return Math.min(safeBands - 1, Math.floor(clamped * safeBands));
}

/**
 * Compute per-cell normalized depth values and quantized depth bands.
 * - "off": flat 2D plane.
 * - "simulated": local heuristic field blending smoothed luminance, edge energy, and center salience.
 * - "custom": reads grayscale intensity from a user-supplied depth map (falls back to simulated if absent).
 */
export function computeDepthGrid(
  sampled: SampledGrid,
  options: DepthComputeOptions,
): DepthGrid {
  const { columns, rows, luminance, alpha } = sampled;
  const total = columns * rows;
  const values = new Float32Array(total);
  const bands = new Uint8Array(total);
  const bandCount = Math.max(1, Math.round(options.bandCount));

  if (options.mode === "off") {
    return {
      columns,
      rows,
      values,
      bands,
      bandCount: 1,
      mode: "off",
    };
  }

  const useCustom =
    options.mode === "custom" &&
    options.customPixels &&
    options.customPixels.length >= total * 4;

  if (useCustom && options.customPixels) {
    for (let i = 0; i < total; i++) {
      if (alpha[i] <= 0.02) {
        values[i] = 0;
        bands[i] = 0;
        continue;
      }
      const p = i * 4;
      const raw = rgbToLuminance(
        options.customPixels[p],
        options.customPixels[p + 1],
        options.customPixels[p + 2],
      );
      const z = options.invert ? 1 - raw : raw;
      values[i] = z;
      bands[i] = quantizeDepthBand(z, bandCount);
    }
    return { columns, rows, values, bands, bandCount, mode: "custom" };
  }

  // Simulated depth heuristic: 3x3 smoothed tone + local gradient + gentle radial salience
  const halfCols = Math.max(1, columns * 0.5);
  const halfRows = Math.max(1, rows * 0.5);

  for (let y = 0; y < rows; y++) {
    const ny = (y - halfRows) / halfRows;
    for (let x = 0; x < columns; x++) {
      const idx = y * columns + x;
      if (alpha[idx] <= 0.02) {
        values[idx] = 0;
        bands[idx] = 0;
        continue;
      }

      let sum = 0;
      let count = 0;
      let minL = 1;
      let maxL = 0;
      for (let oy = -1; oy <= 1; oy++) {
        const sy = Math.min(rows - 1, Math.max(0, y + oy));
        for (let ox = -1; ox <= 1; ox++) {
          const sx = Math.min(columns - 1, Math.max(0, x + ox));
          const neighbor = luminance[sy * columns + sx];
          sum += neighbor;
          count++;
          if (neighbor < minL) minL = neighbor;
          if (neighbor > maxL) maxL = neighbor;
        }
      }

      const smoothedLum = sum / count;
      const localContrast = maxL - minL;
      const nx = (x - halfCols) / halfCols;
      const radial = Math.min(1, Math.sqrt(nx * nx + ny * ny));
      const salience = 1 - radial * 0.38;

      const raw = Math.min(
        1,
        Math.max(0, smoothedLum * 0.58 + localContrast * 0.24 + salience * 0.24),
      );
      const z = options.invert ? 1 - raw : raw;
      values[idx] = z;
      bands[idx] = quantizeDepthBand(z, bandCount);
    }
  }

  return {
    columns,
    rows,
    values,
    bands,
    bandCount,
    mode: options.mode === "custom" ? "simulated" : "simulated",
  };
}
