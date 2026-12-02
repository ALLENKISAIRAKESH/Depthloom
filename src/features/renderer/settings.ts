import type { RendererSettings } from "./types";

export const DEFAULT_CUSTOM_RAMP = " .:-=+*#%@";

export const SETTINGS_LIMITS = {
  columns: { min: 40, max: 200, step: 4 },
  contrast: { min: 0.4, max: 2.2, step: 0.1 },
  brightness: { min: -0.35, max: 0.35, step: 0.02 },
  depthStrength: { min: 0, max: 1, step: 0.05 },
  depthBands: { min: 3, max: 5, step: 1 },
  motionStrength: { min: 0, max: 1.5, step: 0.05 },
  motionRadius: { min: 60, max: 260, step: 10 },
} as const;

export const DEFAULT_SETTINGS: RendererSettings = {
  columns: 112,
  glyphSet: "standard",
  customRamp: DEFAULT_CUSTOM_RAMP,
  contrast: 1.0,
  brightness: 0.0,
  invert: false,
  palette: "original",
  fitMode: "contain",
  background: "darkroom",
  depthMode: "simulated",
  depthStrength: 0.55,
  depthInvert: false,
  depthBands: 4,
  depthPreview: false,
  motionEnabled: true,
  motionStrength: 0.85,
  motionRadius: 145,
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
  const validGlyphSets = new Set(["standard", "blocks", "minimal", "dots", "custom"]);
  const validPalettes = new Set(["original", "mint", "amber", "ice", "mono"]);
  const validFits = new Set(["contain", "cover"]);
  const validBackgrounds = new Set(["darkroom", "charcoal", "transparent"]);
  const validDepthModes = new Set(["off", "simulated", "custom", "ai"]);
  const validScales = new Set([1, 2, 3]);

  const rawRamp = typeof partial.customRamp === "string" ? partial.customRamp : base.customRamp;
  const trimmedRamp = rawRamp.replace(/[\r\n\t]/g, "").slice(0, 96);

  return {
    columns: Math.round(
      clampNumber(
        partial.columns ?? base.columns,
        SETTINGS_LIMITS.columns.min,
        SETTINGS_LIMITS.columns.max,
        base.columns,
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
    motionStrength: Number(
      clampNumber(
        partial.motionStrength ?? base.motionStrength,
        SETTINGS_LIMITS.motionStrength.min,
        SETTINGS_LIMITS.motionStrength.max,
        base.motionStrength,
      ).toFixed(2),
    ),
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
