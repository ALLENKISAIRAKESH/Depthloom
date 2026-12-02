import { DEFAULT_SETTINGS, sanitizeSettings } from "../renderer/settings";
import type { PresetDefinition, RendererSettings } from "../renderer/types";

export const CURATED_PRESETS: PresetDefinition[] = [
  {
    id: "studio-mint",
    name: "Studio Mint",
    description: "Balanced standard glyphs in crisp electric mint",
    settings: {
      columns: 112,
      glyphSet: "standard",
      contrast: 1.1,
      brightness: 0.0,
      invert: false,
      palette: "mint",
      background: "darkroom",
      depthMode: "simulated",
      depthStrength: 0.55,
    },
  },
  {
    id: "original-signal",
    name: "Original Signal",
    description: "True source colors with fine typographic density",
    settings: {
      columns: 124,
      glyphSet: "standard",
      contrast: 1.05,
      brightness: 0.0,
      invert: false,
      palette: "original",
      background: "darkroom",
      depthMode: "simulated",
      depthStrength: 0.5,
    },
  },
  {
    id: "noir-halftone",
    name: "Noir Halftone",
    description: "High-contrast monochrome dot cadence",
    settings: {
      columns: 96,
      glyphSet: "dots",
      contrast: 1.45,
      brightness: -0.02,
      invert: false,
      palette: "mono",
      background: "darkroom",
      depthMode: "simulated",
      depthStrength: 0.65,
    },
  },
  {
    id: "amber-matrix",
    name: "Amber Matrix",
    description: "Warm phosphor blocks with strong tonal bite",
    settings: {
      columns: 84,
      glyphSet: "blocks",
      contrast: 1.3,
      brightness: 0.04,
      invert: false,
      palette: "amber",
      background: "charcoal",
      depthMode: "simulated",
      depthStrength: 0.7,
    },
  },
  {
    id: "blueprint-ice",
    name: "Blueprint Ice",
    description: "Minimal geometric characters with cool depth parallax",
    settings: {
      columns: 104,
      glyphSet: "minimal",
      contrast: 1.25,
      brightness: 0.02,
      invert: false,
      palette: "ice",
      background: "darkroom",
      depthMode: "simulated",
      depthStrength: 0.8,
    },
  },
];

export interface SerializedPreset {
  app: "depthloom";
  version: 1;
  settings: RendererSettings;
}

export function serializeSettingsJson(settings: RendererSettings): string {
  const payload: SerializedPreset = {
    app: "depthloom",
    version: 1,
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
