import type { RendererSettings } from "./types";

export const DEFAULT_CUSTOM_RAMP = " .:-=+*#%@";

export const SETTINGS_LIMITS = {
  fontSize: { min: 5, max: 16, step: 1 },
  liveShimmer: { min: 0, max: 1, step: 0.05 },
  liveFlow: { min: 0, max: 6, step: 0.2 },
  waveStrength: { min: 0, max: 40, step: 1 },
  colorBoost: { min: 0.8, max: 1.9, step: 0.05 },
  cutoff: { min: 0, max: 90, step: 2 },
  contrast: { min: 0.4, max: 2.2, step: 0.1 },
  brightness: { min: -0.35, max: 0.35, step: 0.02 },
  depthStrength: { min: 0, max: 1, step: 0.05 },
  depthBands: { min: 3, max: 5, step: 1 },
  motionRadius: { min: 40, max: 220, step: 10 },
} as const;

export const DEFAULT_SETTINGS: RendererSettings = {
  fontSize: 8,
  liveShimmer: 0.45,
  liveFlow: 1.8,
  waveStrength: 18,
  colorBoost: 1.2,
  cutoff: 20,
  glyphSet: "tiers",
  customRamp: DEFAULT_CUSTOM_RAMP,
  contrast: 1.0,
  brightness: 0.0,
  invert: false,
  palette: "original",
  fitMode: "contain",
  background: "void",
  depthMode: "simulated",
  depthStrength: 0.55,
  depthInvert: false,
  depthBands: 4,
  depthPreview: false,
  motionEnabled: true,
  motionRadius: 110,
  exportScale: 2,
};

/** Clamp a numeric value cleanly onto [min, max], falling back when NaN/Infinity. */
export function clampNumber(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

/** Validate and clamp every field of a partial settings object onto safe boundaries. */
export function sanitizeSettings(
  partial: Partial<RendererSettings>,
  base: RendererSettings = DEFAULT_SETTINGS,
): RendererSettings {
  const validGlyphSets = new Set(["tiers", "standard", "blocks", "minimal", "dots", "custom"]);
  const validPalettes = new Set(["original", "mint", "amber", "ice", "mono"]);
  const validFits = new Set(["contain", "cover"]);
  const validBackgrounds = new Set(["void", "darkroom", "transparent"]);
  const validDepthModes = new Set(["off", "simulated", "custom", "ai"]);
  const validScales = new Set([1, 2, 3]);

  const rawRamp = typeof partial.customRamp === "string" ? partial.customRamp : base.customRamp;
  const trimmedRamp = rawRamp.replace(/[\r\n\t]/g, "").slice(0, 96);

  return {
    fontSize: Math.round(
      clampNumber(
        partial.fontSize ?? base.fontSize,
        SETTINGS_LIMITS.fontSize.min,
        SETTINGS_LIMITS.fontSize.max,
        base.fontSize,
      ),
    ),
    liveShimmer: Number(
      clampNumber(
        partial.liveShimmer ?? base.liveShimmer,
        SETTINGS_LIMITS.liveShimmer.min,
        SETTINGS_LIMITS.liveShimmer.max,
        base.liveShimmer,
      ).toFixed(2),
    ),
    liveFlow: Number(
      clampNumber(
        partial.liveFlow ?? base.liveFlow,
        SETTINGS_LIMITS.liveFlow.min,
        SETTINGS_LIMITS.liveFlow.max,
        base.liveFlow,
      ).toFixed(1),
    ),
    waveStrength: Math.round(
      clampNumber(
        partial.waveStrength ?? base.waveStrength,
        SETTINGS_LIMITS.waveStrength.min,
        SETTINGS_LIMITS.waveStrength.max,
        base.waveStrength,
      ),
    ),
    colorBoost: Number(
      clampNumber(
        partial.colorBoost ?? base.colorBoost,
        SETTINGS_LIMITS.colorBoost.min,
        SETTINGS_LIMITS.colorBoost.max,
        base.colorBoost,
      ).toFixed(2),
    ),
    cutoff: Math.round(
      clampNumber(
        partial.cutoff ?? base.cutoff,
        SETTINGS_LIMITS.cutoff.min,
        SETTINGS_LIMITS.cutoff.max,
        base.cutoff,
      ),
    ),
    glyphSet:
      partial.glyphSet && validGlyphSets.has(partial.glyphSet) ? partial.glyphSet : base.glyphSet,
    customRamp: trimmedRamp.length >= 2 ? trimmedRamp : DEFAULT_CUSTOM_RAMP,
    contrast: Number(
      clampNumber(
        partial.contrast ?? base.contrast,
        SETTINGS_LIMITS.contrast.min,
        SETTINGS_LIMITS.contrast.max,
        base.contrast,
      ).toFixed(2),
    ),
    brightness: Number(
      clampNumber(
        partial.brightness ?? base.brightness,
        SETTINGS_LIMITS.brightness.min,
        SETTINGS_LIMITS.brightness.max,
        base.brightness,
      ).toFixed(2),
    ),
    invert: typeof partial.invert === "boolean" ? partial.invert : base.invert,
    palette: partial.palette && validPalettes.has(partial.palette) ? partial.palette : base.palette,
    fitMode: partial.fitMode && validFits.has(partial.fitMode) ? partial.fitMode : base.fitMode,
    background:
      partial.background && validBackgrounds.has(partial.background)
        ? partial.background
        : base.background,
    depthMode:
      partial.depthMode && validDepthModes.has(partial.depthMode)
        ? partial.depthMode
        : base.depthMode,
    depthStrength: Number(
      clampNumber(
        partial.depthStrength ?? base.depthStrength,
        SETTINGS_LIMITS.depthStrength.min,
        SETTINGS_LIMITS.depthStrength.max,
        base.depthStrength,
      ).toFixed(2),
    ),
    depthInvert: typeof partial.depthInvert === "boolean" ? partial.depthInvert : base.depthInvert,
    depthBands: Math.round(
      clampNumber(
        partial.depthBands ?? base.depthBands,
        SETTINGS_LIMITS.depthBands.min,
        SETTINGS_LIMITS.depthBands.max,
        base.depthBands,
      ),
    ),
    depthPreview:
      typeof partial.depthPreview === "boolean" ? partial.depthPreview : base.depthPreview,
    motionEnabled:
      typeof partial.motionEnabled === "boolean" ? partial.motionEnabled : base.motionEnabled,
    motionRadius: Math.round(
      clampNumber(
        partial.motionRadius ?? base.motionRadius,
        SETTINGS_LIMITS.motionRadius.min,
        SETTINGS_LIMITS.motionRadius.max,
        base.motionRadius,
      ),
    ),
    exportScale:
      partial.exportScale && validScales.has(partial.exportScale)
        ? partial.exportScale
        : base.exportScale,
  };
}
