import type { AudioBands } from "../audio/audioReactive";
import { resolveGlyphRamp, selectGlyph } from "./glyphRamp";
import { adjustLuminance } from "./luminance";
import type {
  BackgroundMode,
  DepthGrid,
  PaletteId,
  PointerFieldState,
  RendererSettings,
  SampledGrid,
} from "./types";

export const BACKGROUND_COLORS: Record<BackgroundMode, string | null> = {
  darkroom: "#070a0d",
  charcoal: "#111619",
  transparent: null,
};

const PALETTE_HEX: Record<Exclude<PaletteId, "original">, string> = {
  mint: "#9bf5d0",
  amber: "#ffbd72",
  ice: "#a9d8ff",
  mono: "#edf2ee",
};

export interface RenderOptions {
  dpr: number;
  timeSeconds: number;
  reducedMotion: boolean;
  audioBands?: AudioBands;
}

/**
 * Compute per-band parallax offset in pixels for a given depth value [0..1].
 */
export function computeDepthParallaxOffset(
  depthValue: number,
  depthStrength: number,
  parallaxX: number,
  parallaxY: number,
  dpr: number,
): { px: number; py: number } {
  if (depthStrength <= 0) return { px: 0, py: 0 };
  // Center around mid-plane (0.5) so foreground shifts forward and background shifts opposite
  const layerShift = (depthValue - 0.45) * depthStrength * 20 * dpr;
  return {
    px: parallaxX * layerShift,
    py: parallaxY * layerShift,
  };
}

/**
 * Render pre-sampled image grid and optional depth/pointer fields onto a Canvas 2D context.
 */
export function renderGlyphField(
  ctx: CanvasRenderingContext2D,
  sampled: SampledGrid,
  depth: DepthGrid | null,
  settings: RendererSettings,
  pointer: PointerFieldState,
  options: RenderOptions,
): void {
  const { width, height, columns, rows, cellW, cellH, pixels, luminance, alpha } = sampled;
  const { dpr, timeSeconds, reducedMotion, audioBands } = options;

  const bgColor = BACKGROUND_COLORS[settings.background];
  if (bgColor) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, width, height);
  } else {
    ctx.clearRect(0, 0, width, height);
  }

  // Optional depth preview mode: visualize quantized depth bands directly
  if (settings.depthPreview && depth && settings.depthMode !== "off") {
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < columns; x++) {
        const idx = y * columns + x;
        if (alpha[idx] <= 0.02) continue;
        const bandRatio =
          depth.bandCount > 1 ? depth.bands[idx] / (depth.bandCount - 1) : depth.values[idx];
        const shade = Math.round(25 + bandRatio * 205);
        const mintGlow = Math.round(45 + bandRatio * 195);
        ctx.fillStyle = `rgba(${Math.round(shade * 0.55)}, ${mintGlow}, ${Math.round(shade * 0.85)}, ${alpha[idx]})`;
        ctx.fillRect(x * cellW, y * cellH, Math.ceil(cellW), Math.ceil(cellH));
      }
    }
    return;
  }

  const ramp = resolveGlyphRamp(settings.glyphSet, settings.customRamp);
  const audioEnergy = audioBands ? audioBands.energy : 0;
  const audioBass = audioBands ? audioBands.bass : 0;
  const fontScale = 0.9 + (!reducedMotion ? audioBass * 0.14 : 0);
  const fontPx = Math.max(4, Math.ceil(cellH * fontScale));
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `${fontPx}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;

  const motionActive =
    settings.motionEnabled && !reducedMotion && settings.motionStrength > 0;
  const rippleActive = motionActive && pointer.energy > 0.005;
  const audioRippleActive = !reducedMotion && audioEnergy > 0.03;
  const centerX = width * 0.5;
  const centerY = height * 0.5;
  const pointerX = pointer.x * dpr;
  const pointerY = pointer.y * dpr;
  const radius = settings.motionRadius * dpr;
  const useDepth = depth !== null && settings.depthMode !== "off" && settings.depthStrength > 0;

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      const idx = y * columns + x;
      const cellAlpha = alpha[idx];
      if (cellAlpha <= 0.02) continue;

      const tone = adjustLuminance(
        luminance[idx],
        settings.contrast,
        settings.brightness,
        settings.invert,
      );
      const glyph = selectGlyph(tone, ramp);
      if (glyph === " ") continue;

      const baseX = (x + 0.5) * cellW;
      const baseY = (y + 0.5) * cellH;
      let offsetX = 0;
      let offsetY = 0;

      const depthValue = useDepth && depth ? depth.values[idx] : 0.5;
      if (useDepth && motionActive) {
        const parallax = computeDepthParallaxOffset(
          depthValue,
          settings.depthStrength,
          pointer.parallaxX,
          pointer.parallaxY,
          dpr,
        );
        offsetX += parallax.px;
        offsetY += parallax.py;
      }

      if (rippleActive) {
        const dx = baseX - pointerX;
        const dy = baseY - pointerY;
        const distance = Math.sqrt(dx * dx + dy * dy);
        if (distance < radius && distance > 0.1) {
          const falloff = (1 - distance / radius) ** 2;
          const depthScale = useDepth ? 0.55 + depthValue * 0.75 : 1;
          const amplitude = 10 * settings.motionStrength * pointer.energy * depthScale * dpr;
          const wave = Math.sin(distance * 0.055 - timeSeconds * 5) * amplitude * falloff;
          offsetX += (dx / distance) * wave;
          offsetY += (dy / distance) * wave;
        }
      }

      if (audioRippleActive) {
        const adx = baseX - centerX;
        const ady = baseY - centerY;
        const dist = Math.sqrt(adx * adx + ady * ady);
        if (dist > 0.1) {
          const pulse = Math.sin(dist * 0.03 - timeSeconds * 6) * audioEnergy * 7 * dpr;
          const depthScale = useDepth ? 0.5 + depthValue : 1;
          offsetX += (adx / dist) * pulse * depthScale;
          offsetY += (ady / dist) * pulse * depthScale;
        }
      }

      const depthBoost = useDepth ? 0.85 + depthValue * 0.25 : 1;

      if (settings.palette === "original") {
        const p = idx * 4;
        const boost = (0.55 + tone * 0.65) * depthBoost;
        const r = Math.min(255, Math.round(pixels[p] * boost));
        const g = Math.min(255, Math.round(pixels[p + 1] * boost));
        const b = Math.min(255, Math.round(pixels[p + 2] * boost));
        ctx.globalAlpha = cellAlpha;
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      } else {
        ctx.fillStyle = PALETTE_HEX[settings.palette];
        ctx.globalAlpha = Math.min(1, (0.24 + tone * 0.76) * depthBoost * cellAlpha);
      }

      ctx.fillText(glyph, baseX + offsetX, baseY + offsetY);
    }
  }

  ctx.globalAlpha = 1;
}
