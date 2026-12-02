import { describe, expect, it } from "vitest";
import { parseSettingsJson, serializeSettingsJson } from "../src/features/presets/presets";
import { DEFAULT_SETTINGS, SETTINGS_LIMITS } from "../src/features/renderer/settings";

describe("presets and settings validation", () => {
  it("round-trips valid kinetic settings via JSON", () => {
    const json = serializeSettingsJson({
      ...DEFAULT_SETTINGS,
      fontSize: 11,
      waveStrength: 28,
      palette: "mint",
    });
    const parsed = parseSettingsJson(json);
    expect(parsed.fontSize).toBe(11);
    expect(parsed.waveStrength).toBe(28);
    expect(parsed.palette).toBe("mint");
  });

  it("clamps out-of-range fields and rejects invalid JSON", () => {
    const raw = JSON.stringify({
      fontSize: 9999,
      contrast: -5,
      cutoff: 500,
      palette: "nonexistent",
      customRamp: "x",
    });
    const parsed = parseSettingsJson(raw);
    expect(parsed.fontSize).toBe(SETTINGS_LIMITS.fontSize.max);
    expect(parsed.contrast).toBe(SETTINGS_LIMITS.contrast.min);
    expect(parsed.cutoff).toBe(SETTINGS_LIMITS.cutoff.max);
    expect(parsed.palette).toBe(DEFAULT_SETTINGS.palette);
    expect(parsed.customRamp).toBe(DEFAULT_SETTINGS.customRamp);

    expect(() => parseSettingsJson("{broken")).toThrow();
  });
});
