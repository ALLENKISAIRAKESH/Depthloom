import { rgbToLuminance } from "./luminance";
import type { DecodedImage, FitMode, GridMetrics, SampledGrid } from "./types";

export const DEFAULT_GLYPH_ASPECT = 0.62;

export interface SourcePlacement {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
}

/**
 * Compute calibrated glyph cell dimensions and row count for a target surface.
 */
export function computeGridMetrics(
  width: number,
  height: number,
  columns: number,
  glyphAspect = DEFAULT_GLYPH_ASPECT,
): GridMetrics {
  const safeWidth = Math.max(1, Math.round(width));
  const safeHeight = Math.max(1, Math.round(height));
  const safeColumns = Math.max(1, Math.round(columns));
  const cellW = safeWidth / safeColumns;
  const cellH = Math.max(1, cellW / glyphAspect);
  const rows = Math.max(1, Math.ceil(safeHeight / cellH));
  return {
    columns: safeColumns,
    rows,
    cellW,
    cellH,
    offsetX: 0,
    offsetY: 0,
    renderW: safeWidth,
    renderH: safeHeight,
    width: safeWidth,
    height: safeHeight,
  };
}

/**
 * Compute source/destination rectangles for "contain" or "cover" sampling.
 */
export function computeSourcePlacement(
  srcWidth: number,
  srcHeight: number,
  dstWidth: number,
  dstHeight: number,
  fitMode: FitMode,
  glyphAspect = DEFAULT_GLYPH_ASPECT,
): SourcePlacement {
  const safeSrcW = Math.max(1, srcWidth);
  const safeSrcH = Math.max(1, srcHeight);
  const safeDstW = Math.max(1, dstWidth);
  const safeDstH = Math.max(1, dstHeight);

  const visualDstW = safeDstW * glyphAspect;
  const visualDstH = safeDstH;

  if (fitMode === "cover") {
    const scale = Math.max(visualDstW / safeSrcW, visualDstH / safeSrcH);
    const sw = visualDstW / scale;
    const sh = visualDstH / scale;
    return {
      sx: (safeSrcW - sw) / 2,
      sy: (safeSrcH - sh) / 2,
      sw,
      sh,
      dx: 0,
      dy: 0,
      dw: safeDstW,
      dh: safeDstH,
    };
  }

  const scale = Math.min(visualDstW / safeSrcW, visualDstH / safeSrcH);
  const dw = Math.max(1, (safeSrcW * scale) / glyphAspect);
  const dh = Math.max(1, safeSrcH * scale);
  return {
    sx: 0,
    sy: 0,
    sw: safeSrcW,
    sh: safeSrcH,
    dx: (safeDstW - dw) / 2,
    dy: (safeDstH - dh) / 2,
    dw,
    dh,
  };
}

/**
 * Downsample an image directly to the grid dimensions (columns x rows)
 * and precompute luminance/alpha arrays once.
 */
export function sampleImageToGrid(
  image: DecodedImage,
  metrics: GridMetrics,
  _fitMode: FitMode,
  scratchCanvas?: HTMLCanvasElement,
): SampledGrid | null {
  const canvas = scratchCanvas ?? document.createElement("canvas");
  canvas.width = metrics.columns;
  canvas.height = metrics.rows;

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  ctx.clearRect(0, 0, metrics.columns, metrics.rows);
  ctx.drawImage(image.source, 0, 0, metrics.columns, metrics.rows);

  const pixels = ctx.getImageData(0, 0, metrics.columns, metrics.rows).data;
  const totalCells = metrics.columns * metrics.rows;
  const luminance = new Float32Array(totalCells);
  const alpha = new Float32Array(totalCells);

  for (let idx = 0; idx < totalCells; idx++) {
    const p = idx * 4;
    luminance[idx] = rgbToLuminance(pixels[p], pixels[p + 1], pixels[p + 2]);
    alpha[idx] = pixels[p + 3] / 255;
  }

  return {
    columns: metrics.columns,
    rows: metrics.rows,
    cellW: metrics.cellW,
    cellH: metrics.cellH,
    width: metrics.width,
    height: metrics.height,
    pixels,
    luminance,
    alpha,
  };
}
