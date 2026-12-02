import { resolveDepthGrid, type DepthInferenceResult } from "../depth/depthProvider";
import { createPointerFieldState } from "../interaction/pointerField";
import { buildKineticScene, computeViewportLayout, renderKineticFrame } from "./kineticEngine";
import { sampleImageToGrid } from "./sampleImage";
import type { DecodedImage, ExportScale, RendererSettings } from "./types";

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

/**
 * Render a clean high-resolution PNG from current kinetic settings and trigger download.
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
  const effectiveScale = dims.width / Math.max(1, stageWidth);

  const exportCanvas = document.createElement("canvas");
  exportCanvas.width = dims.width;
  exportCanvas.height = dims.height;
  const ctx = exportCanvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not initialize PNG export canvas.");
  }

  const scaledSettings: RendererSettings = {
    ...settings,
    fontSize: settings.fontSize * effectiveScale,
    depthPreview: false,
  };

  const metrics = computeViewportLayout(
    image.width,
    image.height,
    dims.width,
    dims.height,
    scaledSettings,
  );
  const sampled = sampleImageToGrid(image, metrics, scaledSettings.fitMode);
  if (!sampled) {
    throw new Error("Could not sample image for export.");
  }

  let customDepthPixels: Uint8ClampedArray | null = null;
  if (scaledSettings.depthMode === "custom" && depthImage) {
    const depthSample = sampleImageToGrid(depthImage, metrics, scaledSettings.fitMode);
    customDepthPixels = depthSample?.pixels ?? null;
  }

  const depth = resolveDepthGrid({
    sampled,
    mode: scaledSettings.depthMode,
    bandCount: scaledSettings.depthBands,
    invert: scaledSettings.depthInvert,
    customPixels: customDepthPixels,
    aiInference,
  });

  const scene = buildKineticScene(sampled, metrics, depth, scaledSettings, false);
  renderKineticFrame(ctx, scene, [], createPointerFieldState(), scaledSettings, {
    nowMs: 10_000,
    reducedMotion: true,
    bandCount: depth.bandCount,
    staticExport: true,
  });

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
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return { width: dims.width, height: dims.height, filename };
}
