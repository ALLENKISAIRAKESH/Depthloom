import { DEFAULT_CUSTOM_RAMP } from "./settings";
import type { GlyphSetId } from "./types";

export const KINETIC_TIERS = [
  ".:'`",
  "-~;:",
  "=+*/",
  "17i!?",
  "02345689",
  "#%&$@WM",
] as const;

export const GLYPH_RAMPS: Record<Exclude<GlyphSetId, "custom" | "tiers">, string> = {
  standard: " .'`^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
  blocks: " ░▒▓█",
  minimal: " .:-=+*#%@",
  dots: " ·•●◉█",
};

export const GLYPH_SET_LABELS: Record<GlyphSetId, string> = {
  tiers: "Kinetic — tiered shimmer",
  standard: "Standard — full spectrum",
  blocks: "Block — solid texture",
  minimal: "Minimal — clean shapes",
  dots: "Dots — halftone cadence",
  custom: "Custom — user ramp",
};

export function randomTierChar(tierIdx: number): string {
  const safeTier = Math.min(KINETIC_TIERS.length - 1, Math.max(0, tierIdx));
  const set = KINETIC_TIERS[safeTier];
  return set[Math.floor(Math.random() * set.length)] ?? ".";
}

/**
 * Resolve the ordered glyph ramp string for a given preset or custom input.
 */
export function resolveGlyphRamp(glyphSet: GlyphSetId, customRamp: string): string {
  if (glyphSet === "tiers") {
    return " .:-=+*#%@$";
  }
  if (glyphSet !== "custom") {
    return GLYPH_RAMPS[glyphSet];
  }
  const cleaned = customRamp.replace(/[\r\n\t]/g, "");
  return cleaned.length >= 2 ? cleaned : DEFAULT_CUSTOM_RAMP;
}

/**
 * Map a normalized tone [0..1] onto a glyph inside an ordered ramp.
 */
export function selectGlyph(tone: number, ramp: string): string {
  if (ramp.length === 0) return " ";
  const clamped = Math.min(1, Math.max(0, tone));
  const index = Math.min(ramp.length - 1, Math.floor(clamped * (ramp.length - 1)));
  return ramp[index] ?? " ";
}
