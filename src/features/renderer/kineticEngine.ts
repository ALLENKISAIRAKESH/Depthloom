import type { AudioBands } from "../audio/audioReactive";
import { KINETIC_TIERS, randomTierChar, resolveGlyphRamp, selectGlyph } from "./glyphRamp";
import { adjustLuminance, rgbToLuminance } from "./luminance";
import type {
  BackgroundMode,
  DepthGrid,
  GridMetrics,
  PaletteId,
  PointerFieldState,
  RendererSettings,
  RippleWave,
  SampledGrid,
} from "./types";

export const BACKGROUND_COLORS: Record<BackgroundMode, string | null> = {
  void: "#000000",
  darkroom: "#070a0d",
  transparent: null,
};

const PALETTE_HEX: Record<Exclude<PaletteId, "original">, [number, number, number]> = {
  mint: [155, 245, 208],
  amber: [255, 189, 114],
  ice: [169, 216, 255],
  mono: [236, 242, 238],
};

export interface KineticParticle {
  tx: number;
  ty: number;
  dist: number;
  phase: number;
  r: number;
  g: number;
  b: number;
  luma255: number;
  alpha: number;
  visible: boolean;
  tier: number;
  baseChar: string;
  char: string;
  delay: number;
  depth: number;
  band: number;
}

export interface KineticScene {
  metrics: GridMetrics;
  particles: KineticParticle[];
  revealStart: number;
}

export function boostChannel(value: number, colorBoost: number): number {
  return Math.min(255, Math.max(0, Math.round((value - 128) * colorBoost + 136)));
}

/**
 * Compute viewport-fitting grid layout from source dimensions and desired fontSize.
 */
export function computeViewportLayout(
  srcWidth: number,
  srcHeight: number,
  viewportW: number,
  viewportH: number,
  settings: RendererSettings,
): GridMetrics {
  const safeW = Math.max(1, viewportW);
  const safeH = Math.max(1, viewportH);
  const fontSize = Math.max(4, settings.fontSize);
  const cellW = fontSize * 0.62;
  const cellH = fontSize * 0.96;

  const maxW = safeW * (settings.fitMode === "cover" ? 1 : 0.9);
  const maxH = safeH * (settings.fitMode === "cover" ? 1 : 0.94);
  const aspect = Math.max(1, srcWidth) / Math.max(1, srcHeight);

  let renderW = maxW;
  let renderH = renderW / aspect;

  if (settings.fitMode === "cover") {
    if (renderH < maxH) {
      renderH = maxH;
      renderW = renderH * aspect;
    }
  } else if (renderH > maxH) {
    renderH = maxH;
    renderW = renderH * aspect;
  }

  const columns = Math.max(1, Math.floor(renderW / cellW));
  const rows = Math.max(1, Math.floor(renderH / cellH));
  const offsetX = (safeW - columns * cellW) / 2;
  const offsetY = (safeH - rows * cellH) / 2;

  return {
    columns,
    rows,
    cellW,
    cellH,
    offsetX,
    offsetY,
    renderW,
    renderH,
    width: safeW,
    height: safeH,
  };
}

/**
 * Build an animated particle scene from sampled image pixels + depth grid.
 */
export function buildKineticScene(
  sampled: SampledGrid,
  metrics: GridMetrics,
  depth: DepthGrid | null,
  settings: RendererSettings,
  animateIntro: boolean,
): KineticScene {
  const { columns, rows, cellW, cellH, offsetX, offsetY, renderW, renderH } = metrics;
  const cx = metrics.width * 0.5;
  const cy = metrics.height * 0.5;
  const maxDist = Math.hypot(renderW * 0.5, renderH * 0.5) || 1;
  const ramp = resolveGlyphRamp(settings.glyphSet, settings.customRamp);

  const particles: KineticParticle[] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      const idx = r * columns + c;
      const p = idx * 4;
      const red = sampled.pixels[p];
      const green = sampled.pixels[p + 1];
      const blue = sampled.pixels[p + 2];
      const alpha = sampled.alpha[idx];
      const luma255 = 0.299 * red + 0.587 * green + 0.114 * blue;

      if (alpha < 0.5 || luma255 < settings.cutoff) continue;

      const tone = adjustLuminance(
        sampled.luminance[idx],
        settings.contrast,
        settings.brightness,
        settings.invert,
      );
      const tier = Math.min(
        KINETIC_TIERS.length - 1,
        Math.floor(tone * KINETIC_TIERS.length),
      );
      const baseChar =
        settings.glyphSet === "tiers" ? randomTierChar(tier) : selectGlyph(tone, ramp);

      if (baseChar === " " && settings.glyphSet !== "tiers") continue;

      const tx = offsetX + c * cellW;
      const ty = offsetY + r * cellH;
      const dist = Math.hypot(tx - cx, ty - cy);

      particles.push({
        tx,
        ty,
        dist,
        phase: Math.random() * Math.PI * 2,
        r: boostChannel(red, settings.colorBoost),
        g: boostChannel(green, settings.colorBoost),
        b: boostChannel(blue, settings.colorBoost),
        luma255,
        alpha,
        visible: true,
        tier,
        baseChar,
        char: baseChar,
        delay: animateIntro ? (dist / maxDist) * 1100 + Math.random() * 260 : 0,
        depth: depth ? depth.values[idx] : 0.5,
        band: depth ? depth.bands[idx] : 0,
      });
    }
  }

  return {
    metrics,
    particles,
    revealStart: animateIntro ? performance.now() : performance.now() - 3000,
  };
}

/**
 * Allocate a full grid of particles once for live video/webcam streaming (zero per-frame allocations).
 */
export function buildStreamingKineticScene(
  metrics: GridMetrics,
  animateIntro: boolean,
): KineticScene {
  const { columns, rows, cellW, cellH, offsetX, offsetY, renderW, renderH } = metrics;
  const cx = metrics.width * 0.5;
  const cy = metrics.height * 0.5;
  const maxDist = Math.hypot(renderW * 0.5, renderH * 0.5) || 1;
  const particles: KineticParticle[] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      const tx = offsetX + c * cellW;
      const ty = offsetY + r * cellH;
      const dist = Math.hypot(tx - cx, ty - cy);
      // Approximate gentle dome depth for live video/webcam parallax
      const nx = (c / Math.max(1, columns - 1) - 0.5) * 2;
      const ny = (r / Math.max(1, rows - 1) - 0.5) * 2;
      const radialDepth = Math.max(0, 1 - Math.sqrt(nx * nx + ny * ny) * 0.55);

      particles.push({
        tx,
        ty,
        dist,
        phase: Math.random() * Math.PI * 2,
        r: 0,
        g: 0,
        b: 0,
        luma255: 0,
        alpha: 1,
        visible: false,
        tier: 0,
        baseChar: ".",
        char: ".",
        delay: animateIntro ? (dist / maxDist) * 850 + Math.random() * 200 : 0,
        depth: radialDepth,
        band: Math.min(3, Math.floor(radialDepth * 4)),
      });
    }
  }

  return {
    metrics,
    particles,
    revealStart: animateIntro ? performance.now() : performance.now() - 3000,
  };
}

/**
 * Update a streaming KineticScene in-place from a live video or webcam element.
 */
export function updateStreamingSceneFromVideo(
  scene: KineticScene,
  video: HTMLVideoElement,
  scratchCtx: CanvasRenderingContext2D,
  mirrorHorizontal: boolean,
  settings: RendererSettings,
): void {
  if (video.readyState < 2) return;
  const { columns, rows } = scene.metrics;
  if (columns === 0 || rows === 0) return;

  scratchCtx.save();
  if (mirrorHorizontal) {
    scratchCtx.translate(columns, 0);
    scratchCtx.scale(-1, 1);
  }
  scratchCtx.drawImage(video, 0, 0, columns, rows);
  scratchCtx.restore();

  const { data } = scratchCtx.getImageData(0, 0, columns, rows);
  const ramp = resolveGlyphRamp(settings.glyphSet, settings.customRamp);
  const total = Math.min(scene.particles.length, columns * rows);

  for (let idx = 0; idx < total; idx++) {
    const particle = scene.particles[idx];
    const p = idx * 4;
    const red = data[p];
    const green = data[p + 1];
    const blue = data[p + 2];
    const luma255 = 0.299 * red + 0.587 * green + 0.114 * blue;

    if (luma255 < settings.cutoff) {
      particle.visible = false;
      continue;
    }

    particle.visible = true;
    particle.luma255 = luma255;

    const rawLum = rgbToLuminance(red, green, blue);
    const tone = adjustLuminance(rawLum, settings.contrast, settings.brightness, settings.invert);
    const tier = Math.min(KINETIC_TIERS.length - 1, Math.floor(tone * KINETIC_TIERS.length));

    if (settings.glyphSet === "tiers") {
      if (tier !== particle.tier) {
        particle.tier = tier;
        particle.baseChar = randomTierChar(tier);
      }
    } else {
      particle.tier = tier;
      particle.baseChar = selectGlyph(tone, ramp);
    }

    particle.r = boostChannel(red, settings.colorBoost);
    particle.g = boostChannel(green, settings.colorBoost);
    particle.b = boostChannel(blue, settings.colorBoost);
    if (settings.depthMode !== "off") {
      particle.depth = Math.min(1, Math.max(0, tone * 0.65 + particle.depth * 0.35));
    }
  }
}

export function spawnRippleWave(
  waves: RippleWave[],
  x: number,
  y: number,
  viewportW: number,
  viewportH: number,
  amplitude: number,
): void {
  waves.push({
    x,
    y,
    startTime: performance.now(),
    speed: 370,
    band: 68,
    amplitude,
    maxRadius: Math.hypot(viewportW, viewportH) * 1.15,
  });
}

/**
 * Render one frame of the kinetic ASCII field (intro stagger, shimmer, breathing flow,
 * depth-aware parallax, close-range cursor repulsion, audio pulse, and expanding waves).
 */
export function renderKineticFrame(
  ctx: CanvasRenderingContext2D,
  scene: KineticScene,
  waves: RippleWave[],
  pointer: PointerFieldState,
  settings: RendererSettings,
  options: {
    nowMs: number;
    reducedMotion: boolean;
    bandCount: number;
    audioBands?: AudioBands;
    staticExport?: boolean;
  },
): RippleWave[] {
  const { width, height, cellW, cellH } = scene.metrics;
  const { nowMs, reducedMotion, bandCount, audioBands, staticExport } = options;

  const bg = BACKGROUND_COLORS[settings.background];
  if (bg) {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
  } else {
    ctx.clearRect(0, 0, width, height);
  }

  // Optional depth band preview overlay
  if (settings.depthPreview && settings.depthMode !== "off" && !staticExport) {
    for (let i = 0; i < scene.particles.length; i++) {
      const p = scene.particles[i];
      if (!p.visible) continue;
      const ratio = bandCount > 1 ? p.band / (bandCount - 1) : p.depth;
      const shade = Math.round(35 + ratio * 200);
      const mint = Math.round(60 + ratio * 190);
      ctx.fillStyle = `rgb(${Math.round(shade * 0.5)}, ${mint}, ${Math.round(shade * 0.85)})`;
      ctx.fillRect(p.tx, p.ty, Math.ceil(cellW), Math.ceil(cellH));
    }
    return waves;
  }

  const audioBass = audioBands ? audioBands.bass : 0;
  const audioEnergy = audioBands ? audioBands.energy : 0;
  const fontSize = settings.fontSize + (!reducedMotion && !staticExport ? audioBass * 1.5 : 0);
  ctx.font = `bold ${fontSize.toFixed(1)}px "JetBrains Mono", "Fira Code", ui-monospace, Consolas, monospace`;
  ctx.textBaseline = "top";
  ctx.textAlign = "left";

  const activeWaves = [];
  const survivingWaves: RippleWave[] = [];
  if (!reducedMotion && !staticExport) {
    for (let w = 0; w < waves.length; w++) {
      const wave = waves[w];
      const age = (nowMs - wave.startTime) / 1000;
      const radius = age * wave.speed;
      const pad = wave.band * 1.85;
      if (radius - pad <= wave.maxRadius) {
        survivingWaves.push(wave);
        const minR = Math.max(0, radius - pad);
        const maxR = radius + pad;
        activeWaves.push({
          x: wave.x,
          y: wave.y,
          radius,
          band: wave.band,
          sigma2: 2 * (wave.band * 0.45) * (wave.band * 0.45),
          amplitude: wave.amplitude,
          decay: Math.max(0, 1 - radius / wave.maxRadius),
          minR2: minR * minR,
          maxR2: maxR * maxR,
        });
      }
    }
  }

  const elapsed = staticExport || reducedMotion ? 10_000 : nowMs - scene.revealStart;
  const timeSec = nowMs * 0.001;
  const motionActive = settings.motionEnabled && !reducedMotion && !staticExport;
  const shimmerBase = motionActive ? settings.liveShimmer * 0.085 : 0;
  const flowAmt = motionActive ? settings.liveFlow : 0;
  const useDepth = settings.depthMode !== "off" && settings.depthStrength > 0;
  const radiusSq = settings.motionRadius * settings.motionRadius;
  const paletteOverride = settings.palette !== "original" ? PALETTE_HEX[settings.palette] : null;
  const centerX = width * 0.5;
  const centerY = height * 0.5;

  for (let i = 0; i < scene.particles.length; i++) {
    const p = scene.particles[i];
    if (!p.visible) continue;
    if (elapsed < p.delay) continue;

    let alpha = p.alpha;
    let drawChar = p.baseChar;
    const introAge = elapsed - p.delay;

    if (!staticExport && !reducedMotion && introAge < 420) {
      alpha *= introAge / 420;
      if (Math.random() < 0.35) {
        p.char = randomTierChar(Math.floor(Math.random() * KINETIC_TIERS.length));
      }
      drawChar = p.char;
    } else if (shimmerBase > 0 && settings.glyphSet === "tiers") {
      const regionFactor = p.luma255 < 110 ? 1.4 : p.luma255 < 175 ? 0.75 : 0.3;
      if (Math.random() < shimmerBase * regionFactor) {
        p.baseChar = randomTierChar(p.tier);
      }
      drawChar = p.baseChar;
    }

    let dispX = 0;
    let dispY = 0;

    if (flowAmt > 0) {
      const depthScale = useDepth ? 0.55 + p.depth * 0.9 : 1;
      dispX += Math.sin(timeSec * 1.7 + p.ty * 0.022 + p.tx * 0.007) * flowAmt * depthScale;
      dispY += Math.cos(timeSec * 1.35 + p.tx * 0.018 - p.ty * 0.009) * (flowAmt * 0.65) * depthScale;
    }

    if (useDepth && motionActive) {
      const layerShift = (p.depth - 0.42) * settings.depthStrength * 32;
      dispX += pointer.parallaxX * layerShift;
      dispY += pointer.parallaxY * layerShift;
    }

    let lift = 0;
    if (shimmerBase > 0) {
      const pulse = Math.sin(timeSec * 2.4 - p.dist * 0.016 + p.phase * 0.35);
      if (pulse > 0.88) {
        lift += Math.round((pulse - 0.88) * 180 * settings.liveShimmer);
      }
    }

    if (motionActive && pointer.active) {
      const mdx = p.tx - pointer.x;
      const mdy = p.ty - pointer.y;
      const mdist2 = mdx * mdx + mdy * mdy;
      if (mdist2 < radiusSq && mdist2 > 1) {
        const mdist = Math.sqrt(mdist2);
        const falloff = 1 - mdist / settings.motionRadius;
        const mforce = falloff * falloff * 24;
        dispX += (mdx / mdist) * mforce;
        dispY += (mdy / mdist) * mforce;
        lift += Math.round(falloff * 75);
        if (settings.glyphSet === "tiers" && Math.random() < 0.28) {
          drawChar = randomTierChar(p.tier);
        }
      }
    }

    if (motionActive && audioEnergy > 0.03) {
      const adx = p.tx - centerX;
      const ady = p.ty - centerY;
      const adist = Math.sqrt(adx * adx + ady * ady);
      if (adist > 1) {
        const pulse = Math.sin(adist * 0.035 - timeSec * 6) * audioEnergy * 8;
        dispX += (adx / adist) * pulse;
        dispY += (ady / adist) * pulse;
        lift += Math.round(audioEnergy * 45);
      }
    }

    let waveEnergy = 0;
    for (let w = 0; w < activeWaves.length; w++) {
      const aw = activeWaves[w];
      const dx = p.tx - aw.x;
      const dy = p.ty - aw.y;
      const dist2 = dx * dx + dy * dy;
      if (dist2 < aw.minR2 || dist2 > aw.maxR2) continue;
      const dist = Math.sqrt(dist2);
      const delta = dist - aw.radius;
      const env = Math.exp(-(delta * delta) / aw.sigma2);
      const ripple = Math.cos((delta / aw.band) * Math.PI * 1.6) * env * aw.decay;
      if (dist > 0.001) {
        const push = ripple * aw.amplitude * (useDepth ? 0.65 + p.depth * 0.7 : 1);
        dispX += (dx / dist) * push;
        dispY += (dy / dist) * push;
      }
      waveEnergy += Math.abs(ripple);
    }

    if (waveEnergy > 0.05) {
      lift += Math.min(125, Math.round(waveEnergy * 105));
      if (settings.glyphSet === "tiers" && waveEnergy > 0.22 && Math.random() < 0.55) {
        drawChar = randomTierChar(
          Math.min(KINETIC_TIERS.length - 1, p.tier + (Math.random() < 0.5 ? 1 : 0)),
        );
      }
    }

    if (alpha < 0.999) ctx.globalAlpha = alpha;

    if (paletteOverride) {
      const shade = 0.25 + (p.luma255 / 255) * 0.75;
      const pr = Math.min(255, Math.round(paletteOverride[0] * shade + lift));
      const pg = Math.min(255, Math.round(paletteOverride[1] * shade + lift));
      const pb = Math.min(255, Math.round(paletteOverride[2] * shade + lift));
      ctx.fillStyle = `rgb(${pr},${pg},${pb})`;
    } else if (lift > 0) {
      ctx.fillStyle = `rgb(${Math.min(255, p.r + lift)},${Math.min(255, p.g + lift)},${Math.min(255, p.b + lift)})`;
    } else {
      ctx.fillStyle = `rgb(${p.r},${p.g},${p.b})`;
    }

    ctx.fillText(drawChar, p.tx + dispX, p.ty + dispY);
    if (alpha < 0.999) ctx.globalAlpha = 1;
  }

  return survivingWaves;
}
