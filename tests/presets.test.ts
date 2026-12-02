import { describe, expect, it } from "vitest";
import { parseSettingsJson, serializeSettingsJson } from "../src/features/presets/presets";
import { DEFAULT_SETTINGS, SETTINGS_LIMITS } from "../src/features/renderer/settings";

describe("presets and settings validation", () => {
  it("round-trips valid settings via JSON", () => {
    const json = serializeSettingsJson({ ...DEFAULT_SETTINGS, columns: 140, palette: "mint" });
    const parsed = parseSettingsJson(json);
    expect(parsed.columns).toBe(140);
    expect(parsed.palette).toBe("mint");
  });

  it("clamps out-of-range fields and rejects invalid JSON", () => {
    const raw = JSON.stringify({
      columns: 9999,
      contrast: -5,
      palette: "nonexistent",
      customRamp: "x",
    });
    const parsed = parseSettingsJson(raw);
    expect(parsed.columns).toBe(SETTINGS_LIMITS.columns.max);
    expect(parsed.contrast).toBe(SETTINGS_LIMITS.contrast.min);
    expect(parsed.palette).toBe(DEFAULT_SETTINGS.palette);
    expect(parsed.customRamp).toBe(DEFAULT_SETTINGS.customRamp);

    expect(() => parseSettingsJson("{broken")).toThrow();
  });
});
