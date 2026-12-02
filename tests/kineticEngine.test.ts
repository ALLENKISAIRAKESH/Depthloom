import { describe, expect, it } from "vitest";
import {
  boostChannel,
  buildKineticScene,
  computeViewportLayout,
  spawnRippleWave,
} from "../src/features/renderer/kineticEngine";
import { DEFAULT_SETTINGS } from "../src/features/renderer/settings";
import type { SampledGrid } from "../src/features/renderer/types";

describe("kineticEngine", () => {
  it("boosts RGB channels cleanly within [0, 255]", () => {
    expect(boostChannel(0, 1.5)).toBe(0);
    expect(boostChannel(255, 1.5)).toBe(255);
    expect(boostChannel(200, 1.2)).toBeGreaterThan(200);
  });

  it("filters out dark pixels below cutoff and builds kinetic particles", () => {
    const metrics = computeViewportLayout(100, 100, 800, 600, DEFAULT_SETTINGS);
    const total = metrics.columns * metrics.rows;
    const pixels = new Uint8ClampedArray(total * 4);
    const luminance = new Float32Array(total);
    const alpha = new Float32Array(total).fill(1);

    // First pixel dark (below cutoff 20), second pixel bright
    pixels[0] = 5;
    pixels[1] = 5;
    pixels[2] = 5;
    pixels[3] = 255;
    luminance[0] = 5 / 255;

    pixels[4] = 240;
    pixels[5] = 240;
    pixels[6] = 240;
    pixels[7] = 255;
    luminance[1] = 240 / 255;

    const sampled: SampledGrid = {
      columns: metrics.columns,
      rows: metrics.rows,
      cellW: metrics.cellW,
      cellH: metrics.cellH,
      width: metrics.width,
      height: metrics.height,
      pixels,
      luminance,
      alpha,
    };

    const scene = buildKineticScene(sampled, metrics, null, DEFAULT_SETTINGS, true);
    expect(scene.particles.length).toBe(1);
    expect(scene.particles[0].luma255).toBeGreaterThan(200);
  });

  it("spawns expanding ripple waves with viewport-derived maxRadius", () => {
    const waves = [];
    spawnRippleWave(waves, 400, 300, 1280, 720, 20);
    expect(waves.length).toBe(1);
    expect(waves[0].amplitude).toBe(20);
    expect(waves[0].maxRadius).toBeGreaterThan(1400);
  });
});
