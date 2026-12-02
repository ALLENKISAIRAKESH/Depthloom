export type GlyphSetId = "standard" | "blocks" | "minimal" | "dots" | "custom";

export type PaletteId = "original" | "mint" | "amber" | "ice" | "mono";

export type FitMode = "contain" | "cover";

export type BackgroundMode = "darkroom" | "charcoal" | "transparent";

export type DepthMode = "off" | "simulated" | "custom" | "ai";

export type ExportScale = 1 | 2 | 3;

export interface RendererSettings {
  columns: number;
  glyphSet: GlyphSetId;
  customRamp: string;
  contrast: number;
  brightness: number;
  invert: boolean;
  palette: PaletteId;
  fitMode: FitMode;
  background: BackgroundMode;
  depthMode: DepthMode;
  depthStrength: number;
  depthInvert: boolean;
  depthBands: number;
  depthPreview: boolean;
  motionEnabled: boolean;
  motionStrength: number;
  motionRadius: number;
  exportScale: ExportScale;
}

export interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  name: string;
  cleanup: () => void;
}

export interface GridMetrics {
  columns: number;
  rows: number;
  cellW: number;
  cellH: number;
  width: number;
  height: number;
}

export interface SampledGrid {
  columns: number;
  rows: number;
  cellW: number;
  cellH: number;
  width: number;
  height: number;
  /** Interleaved RGBA bytes of length columns * rows * 4. */
  pixels: Uint8ClampedArray;
  /** Precomputed source luminance [0..1] per cell (length columns * rows). */
  luminance: Float32Array;
  /** Normalized alpha [0..1] per cell (length columns * rows). */
  alpha: Float32Array;
}

export interface DepthGrid {
  columns: number;
  rows: number;
  /** Normalized depth [0..1] where 1 is nearest foreground. */
  values: Float32Array;
  /** Quantized band index [0..bands - 1]. */
  bands: Uint8Array;
  bandCount: number;
  mode: DepthMode;
}

export interface PointerFieldState {
  /** Normalized pointer position in canvas CSS coordinates. */
  x: number;
  y: number;
  /** Smoothed parallax offset in [-1..1] relative to canvas center. */
  parallaxX: number;
  parallaxY: number;
  targetParallaxX: number;
  targetParallaxY: number;
  /** Active field intensity [0..1] for smooth attack and decay. */
  energy: number;
  active: boolean;
}

export interface PresetDefinition {
  id: string;
  name: string;
  description: string;
  settings: Partial<RendererSettings>;
}
