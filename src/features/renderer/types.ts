export type GlyphSetId = "tiers" | "standard" | "blocks" | "minimal" | "dots" | "custom";

export type PaletteId = "original" | "mint" | "amber" | "ice" | "mono";

export type FitMode = "contain" | "cover";

export type BackgroundMode = "void" | "darkroom" | "transparent";

export type DepthMode = "off" | "simulated" | "custom" | "ai";

export type ExportScale = 1 | 2 | 3;

export type SourceMode = "none" | "image" | "video" | "webcam";

export interface RendererSettings {
  fontSize: number;
  liveShimmer: number;
  liveFlow: number;
  waveStrength: number;
  colorBoost: number;
  cutoff: number;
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
  motionRadius: number;
  exportScale: ExportScale;
}

export interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  name: string;
  previewUrl: string;
  cleanup: () => void;
}

export interface GridMetrics {
  columns: number;
  rows: number;
  cellW: number;
  cellH: number;
  offsetX: number;
  offsetY: number;
  renderW: number;
  renderH: number;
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
  pixels: Uint8ClampedArray;
  luminance: Float32Array;
  alpha: Float32Array;
}

export interface DepthGrid {
  columns: number;
  rows: number;
  values: Float32Array;
  bands: Uint8Array;
  bandCount: number;
  mode: DepthMode;
}

export interface PointerFieldState {
  x: number;
  y: number;
  parallaxX: number;
  parallaxY: number;
  targetParallaxX: number;
  targetParallaxY: number;
  energy: number;
  active: boolean;
}

export interface RippleWave {
  x: number;
  y: number;
  startTime: number;
  speed: number;
  band: number;
  amplitude: number;
  maxRadius: number;
}

export interface PresetDefinition {
  id: string;
  name: string;
  description: string;
  settings: Partial<RendererSettings>;
}
