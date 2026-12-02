import { resolveDepthGrid, type DepthInferenceResult } from "../depth/depthProvider";
import { renderGlyphField } from "./renderGlyphs";
import { computeGridMetrics, sampleImageToGrid } from "./sampleImage";
import type { DecodedImage, ExportScale, PointerFieldState, RendererSettings } from "./types";

export const MAX_EXPORT_SIDE = 4096;

export interface ExportDimensions {
  width: number;
  height: number;
}

/**
 * Compute target PNG export pixel dimensions from stage CSS dimensions and scale,
 * clamped safely so huge canvases do not exhaust browser memory.
 */
export function computeExportDimensions(
  stageWidth: number,
  stageHeight: number,
  scale: ExportScale,
): ExportDimensions {
  const safeW = Math.max(1, Math.round(stageWidth));
  const safeH = Math.max(1, Math.round(stageHeight));
  let width = safeW * scale;
  let height = safeH * scale;

  const largest = Math.max(width, height);
  if (largest > MAX_EXPORT_SIDE) {
    const ratio = MAX_EXPORT_SIDE / largest;
    width = Math.max(1, Math.round(width * ratio));
    height = Math.max(1, Math.round(height * ratio));
  }

  return { width, height };
}

export function buildExportFilename(imageName: string): string {
  const base = imageName.replace(/\.[^.]+$/, "").replace(/[^\w\-]+/g, "-").replace(/^-+|-+$/g, "");
  return `${base || "depthloom"}-artwork.png`;
}

const STATIC_POINTER: PointerFieldState = {
  x: -1000,
  y: -1000,
  parallaxX: 0,
  parallaxY: 0,
  targetParallaxX: 0,
  targetParallaxY: 0,
  energy: 0,
  active: false,
};

/**
 * Render a clean, un-rippled high-resolution PNG from current settings and trigger download.
 */
export async function exportArtworkPng(params: {
  image: DecodedImage;
  depthImage: DecodedImage | null;
  aiInference?: DepthInferenceResult | null;
  stageWidth: number;
  stageHeight: number;
  settings: RendererSettings;
}): Promise<{ width: number; height: number; filename: string }> {
  const { image, depthImage, aiInference, stageWidth, stageHeight, settings } = params;
  const dims = computeExportDimensions(stageWidth, stageHeight, settings.exportScale);

  const exportCanvas = document.createElement("canvas");
  exportCanvas.width = dims.width;
  exportCanvas.height = dims.height;
  const ctx = exportCanvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not initialize PNG export canvas.");
  }

  const metrics = computeGridMetrics(dims.width, dims.height, settings.columns);
  const sampled = sampleImageToGrid(image, metrics, settings.fitMode);
  if (!sampled) {
    throw new Error("Could not sample image for export.");
  }

  let customDepthPixels: Uint8ClampedArray | null = null;
  if (settings.depthMode === "custom" && depthImage) {
    const depthSample = sampleImageToGrid(depthImage, metrics, settings.fitMode);
    customDepthPixels = depthSample?.pixels ?? null;
  }

  const depth = resolveDepthGrid({
    sampled,
    mode: settings.depthMode,
    bandCount: settings.depthBands,
    invert: settings.depthInvert,
    customPixels: customDepthPixels,
    aiInference,
  });

  // Always render export without depthPreview heatmap unless explicitly intended,
  // and without transient pointer ripple
  renderGlyphField(
    ctx,
    sampled,
    depth,
    { ...settings, depthPreview: false },
    STATIC_POINTER,
    {
      dpr: dims.width / Math.max(1, stageWidth),
      timeSeconds: 0,
      reducedMotion: true,
    },
  );

  const blob = await new Promise<Blob | null>((resolve) =>
    exportCanvas.toBlob(resolve, "image/png"),
  );
  exportCanvas.width = 0;
  exportCanvas.height = 0;

  if (!blob) {
    throw new Error("PNG encoding failed. Try a smaller export scale.");
  }

  const filename = buildExportFilename(image.name);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  // Defer revocation slightly so Safari/Firefox finish reading the blob URL
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return { width: dims.width, height: dims.height, filename };
}
