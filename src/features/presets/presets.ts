import { DEFAULT_SETTINGS, sanitizeSettings } from "../renderer/settings";
import type { PresetDefinition, RendererSettings } from "../renderer/types";

export const CURATED_PRESETS: PresetDefinition[] = [
  {
    id: "kinetic-portrait",
    name: "Kinetic Void",
    description: "Vivid full-color shimmering tiers floating on pure black",
    settings: {
      fontSize: 8,
      liveShimmer: 0.45,
      liveFlow: 1.8,
      waveStrength: 18,
      colorBoost: 1.2,
      cutoff: 20,
      glyphSet: "tiers",
      palette: "original",
      background: "void",
      depthMode: "simulated",
      depthStrength: 0.55,
    },
  },
  {
    id: "studio-mint",
    name: "Studio Mint",
    description: "Electric mint glyph tiers with balanced depth parallax",
    settings: {
      fontSize: 8,
      liveShimmer: 0.35,
      liveFlow: 1.4,
      colorBoost: 1.25,
      cutoff: 16,
      glyphSet: "standard",
      palette: "mint",
      background: "darkroom",
      depthMode: "simulated",
      depthStrength: 0.6,
    },
  },
  {
    id: "noir-halftone",
    name: "Noir Halftone",
    description: "High-contrast monochrome dot cadence",
    settings: {
      fontSize: 9,
      liveShimmer: 0.2,
      liveFlow: 1.0,
      contrast: 1.45,
      cutoff: 24,
      glyphSet: "dots",
      palette: "mono",
      background: "void",
      depthMode: "simulated",
      depthStrength: 0.65,
    },
  },
  {
    id: "amber-matrix",
    name: "Amber Matrix",
    description: "Warm phosphor blocks with strong depth breathing",
    settings: {
      fontSize: 10,
      liveShimmer: 0.3,
      liveFlow: 2.2,
      contrast: 1.3,
      cutoff: 18,
      glyphSet: "blocks",
      palette: "amber",
      background: "void",
      depthMode: "simulated",
      depthStrength: 0.75,
    },
  },
  {
    id: "blueprint-ice",
    name: "Blueprint Ice",
    description: "Cool minimal shapes with deep interactive waves",
    settings: {
      fontSize: 8,
      liveShimmer: 0.4,
      liveFlow: 1.6,
      waveStrength: 24,
      cutoff: 18,
      glyphSet: "minimal",
      palette: "ice",
      background: "darkroom",
      depthMode: "simulated",
      depthStrength: 0.8,
    },
  },
];

export interface SerializedPreset {
  app: "depthloom";
  version: 2;
  settings: RendererSettings;
}

export function serializeSettingsJson(settings: RendererSettings): string {
  const payload: SerializedPreset = {
    app: "depthloom",
    version: 2,
    settings: sanitizeSettings(settings),
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Parse and validate a user-imported JSON preset file into clamped RendererSettings.
 */
export function parseSettingsJson(raw: string): RendererSettings {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Preset file is not valid JSON.");
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("Preset file has an invalid structure.");
  }

  const record = parsed as Record<string, unknown>;
  const candidate =
    record.settings && typeof record.settings === "object"
      ? (record.settings as Partial<RendererSettings>)
      : (record as Partial<RendererSettings>);

  return sanitizeSettings(candidate, DEFAULT_SETTINGS);
}
