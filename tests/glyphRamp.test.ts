import { describe, expect, it } from "vitest";
import { GLYPH_RAMPS, resolveGlyphRamp, selectGlyph } from "../src/features/renderer/glyphRamp";

describe("glyphRamp", () => {
  it("maps dark tones to sparse glyphs and bright highlights to dense glyphs", () => {
    const ramp = GLYPH_RAMPS.minimal; // " .:-=+*#%@"
    expect(selectGlyph(0, ramp)).toBe(" ");
    expect(selectGlyph(1, ramp)).toBe("@");
    expect(selectGlyph(-0.5, ramp)).toBe(" ");
    expect(selectGlyph(1.5, ramp)).toBe("@");
  });

  it("resolves custom ramps and falls back safely when too short", () => {
    expect(resolveGlyphRamp("custom", " .#")).toBe(" .#");
    expect(resolveGlyphRamp("custom", "x")).toBe(" .:-=+*#%@");
    expect(resolveGlyphRamp("blocks", "ignored")).toBe(GLYPH_RAMPS.blocks);
  });
});
