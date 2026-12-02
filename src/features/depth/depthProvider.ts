import { computeDepthGrid } from "../renderer/depthField";
import type { DepthGrid, DepthMode, SampledGrid } from "../renderer/types";

export const LOCAL_AI_MODEL_ID = "onnx-community/depth-anything-v2-small";
export const LOCAL_AI_ESTIMATED_MB = "~28 MB (quantized ONNX)";

export type DepthModelStatus = "idle" | "consent-required" | "loading" | "ready" | "error";

export interface DepthInferenceResult {
  width: number;
  height: number;
  /** Normalized depth values [0..1] where 1 is nearest foreground. */
  data: Float32Array;
}

type PipelineFn = (input: unknown) => Promise<{
  depth?: { data: Float32Array | Uint8Array; width: number; height: number };
  predicted_depth?: { data: Float32Array; dims: number[] };
}>;

let cachedPipelinePromise: Promise<PipelineFn> | null = null;

/**
 * Lazy-load @huggingface/transformers from ESM CDN only after explicit user opt-in.
 * Kept isolated behind a provider boundary so the core app never downloads weights automatically.
 */
async function loadLocalDepthPipeline(
  onProgress?: (label: string) => void,
): Promise<PipelineFn> {
  if (!cachedPipelinePromise) {
    cachedPipelinePromise = (async () => {
      onProgress?.("Loading browser inference runtime…");
      const moduleUrl = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.4.0/+esm";
      const transformers = (await import(/* @vite-ignore */ moduleUrl)) as {
        pipeline: (
          task: string,
          model: string,
          options?: Record<string, unknown>,
        ) => Promise<PipelineFn>;
      };

      onProgress?.(`Downloading ${LOCAL_AI_ESTIMATED_MB} depth weights…`);
      return transformers.pipeline("depth-estimation", LOCAL_AI_MODEL_ID, {
        dtype: "q8",
      });
    })();
  }

  try {
    return await cachedPipelinePromise;
  } catch (err) {
    cachedPipelinePromise = null;
    throw err;
  }
}

/**
 * Run monocular depth estimation locally in browser memory on a downscaled offscreen image.
 * Never transmits image bytes to any inference API.
 */
export async function estimateLocalAiDepth(
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  onProgress?: (label: string) => void,
): Promise<DepthInferenceResult> {
  const estimator = await loadLocalDepthPipeline(onProgress);

  // Downscale to at most 384px on longest edge for fast responsive browser inference
  const maxSide = 384;
  const scale = Math.min(1, maxSide / Math.max(sourceWidth, sourceHeight));
  const w = Math.max(32, Math.round(sourceWidth * scale));
  const h = Math.max(32, Math.round(sourceHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Unable to allocate canvas for depth estimation.");
  ctx.drawImage(source, 0, 0, w, h);

  onProgress?.("Estimating relative depth layers locally…");
  const dataUrl = canvas.toDataURL("image/png");
  const output = await estimator(dataUrl);

  const depthMap = output?.depth;
  if (!depthMap || !depthMap.data || depthMap.data.length === 0) {
    throw new Error("Depth model returned an empty map.");
  }

  const raw = depthMap.data;
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] < min) min = raw[i];
    if (raw[i] > max) max = raw[i];
  }
  const span = max - min || 1;
  const normalized = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    normalized[i] = (raw[i] - min) / span;
  }

  return {
    width: depthMap.width || w,
    height: depthMap.height || h,
    data: normalized,
  };
}

/**
 * Sample an inferred DepthInferenceResult onto the active renderer grid and quantize bands.
 */
export function mapAiDepthToGrid(
  sampled: SampledGrid,
  inference: DepthInferenceResult,
  bandCount: number,
  invert: boolean,
): DepthGrid {
  const { columns, rows, alpha } = sampled;
  const total = columns * rows;
  const values = new Float32Array(total);
  const bands = new Uint8Array(total);
  const safeBands = Math.max(1, Math.round(bandCount));

  for (let y = 0; y < rows; y++) {
    const sy = Math.min(inference.height - 1, Math.floor((y / rows) * inference.height));
    for (let x = 0; x < columns; x++) {
      const idx = y * columns + x;
      if (alpha[idx] <= 0.02) continue;
      const sx = Math.min(inference.width - 1, Math.floor((x / columns) * inference.width));
      const raw = inference.data[sy * inference.width + sx] ?? 0;
      const z = invert ? 1 - raw : raw;
      values[idx] = z;
      bands[idx] = Math.min(safeBands - 1, Math.floor(z * safeBands));
    }
  }

  return {
    columns,
    rows,
    values,
    bands,
    bandCount: safeBands,
    mode: "ai" as DepthMode,
  };
}

/**
 * Unified provider entry point with guaranteed fallback to simulated/2D when AI depth is absent.
 */
export function resolveDepthGrid(params: {
  sampled: SampledGrid;
  mode: DepthMode;
  bandCount: number;
  invert: boolean;
  customPixels?: Uint8ClampedArray | null;
  aiInference?: DepthInferenceResult | null;
}): DepthGrid {
  if (params.mode === "ai" && params.aiInference) {
    return mapAiDepthToGrid(
      params.sampled,
      params.aiInference,
      params.bandCount,
      params.invert,
    );
  }
  return computeDepthGrid(params.sampled, {
    mode: params.mode === "ai" ? "simulated" : params.mode,
    bandCount: params.bandCount,
    invert: params.invert,
    customPixels: params.customPixels,
  });
}
