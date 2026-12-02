import { DEFAULT_CUSTOM_RAMP } from "./settings";
import type { GlyphSetId } from "./types";

export const GLYPH_RAMPS: Record<Exclude<GlyphSetId, "custom">, string> = {
  standard: " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
  blocks: " ░▒▓█",
  minimal: " .:-=+*#%@",
  dots: " ·•●◉█",
};

export const GLYPH_SET_LABELS: Record<GlyphSetId, string> = {
  standard: "Standard — full spectrum",
  blocks: "Block — solid texture",
  minimal: "Minimal — clean shapes",
  dots: "Dots — halftone cadence",
  custom: "Custom — user ramp",
};

/**
 * Resolve the ordered glyph ramp string for a given preset or custom input.
 * Ordered from sparsest (brightest/empty) to densest (darkest/solid).
 */
export function resolveGlyphRamp(glyphSet: GlyphSetId, customRamp: string): string {
  if (glyphSet !== "custom") {
    return GLYPH_RAMPS[glyphSet];
  }
  const cleaned = customRamp.replace(/[\r\n\t]/g, "");
  return cleaned.length >= 2 ? cleaned : DEFAULT_CUSTOM_RAMP;
}

/**
 * Map a normalized tone [0..1] onto a glyph inside an ordered ramp.
 * On dark studio surfaces, dark tones (0) map near index 0 (sparse/empty)
 * and bright highlights (1) map near the end (dense/glowing).
 */
export function selectGlyph(tone: number, ramp: string): string {
  if (ramp.length === 0) return " ";
  const clamped = Math.min(1, Math.max(0, tone));
  const index = Math.min(ramp.length - 1, Math.floor(clamped * (ramp.length - 1)));
  return ramp[index] ?? " ";
}
