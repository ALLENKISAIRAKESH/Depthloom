import { describe, expect, it } from "vitest";
import { computeAudioBands, SILENT_AUDIO_BANDS } from "../src/features/audio/audioReactive";

describe("audioReactive", () => {
  it("returns silent bands for empty bins", () => {
    expect(computeAudioBands(new Uint8Array(0))).toEqual(SILENT_AUDIO_BANDS);
  });

  it("computes bounded [0..1] bass, mid, treble, and energy", () => {
    const bins = new Uint8Array(32);
    bins.fill(255, 0, 4); // max bass
    bins.fill(128, 4, 16); // mid
    bins.fill(0, 16); // silent treble

    const bands = computeAudioBands(bins);
    expect(bands.bass).toBeCloseTo(1, 3);
    expect(bands.mid).toBeGreaterThan(0.4);
    expect(bands.treble).toBe(0);
    expect(bands.energy).toBeGreaterThan(0.5);
    expect(bands.energy).toBeLessThanOrEqual(1);
  });
});
