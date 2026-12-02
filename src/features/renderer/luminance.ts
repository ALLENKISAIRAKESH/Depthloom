/**
 * Convert an sRGB byte triplet [0..255] into perceptual relative luminance [0..1].
 */
export function rgbToLuminance(red: number, green: number, blue: number): number {
  const raw = (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255;
  return Math.min(1, Math.max(0, raw));
}

/**
 * Apply brightness, contrast, and optional tonal inversion to normalized luminance [0..1].
 */
export function adjustLuminance(
  luminance: number,
  contrast: number,
  brightness: number,
  invert = false,
): number {
  const shifted = luminance + brightness;
  const contrasted = (shifted - 0.5) * contrast + 0.5;
  const clamped = Math.min(1, Math.max(0, contrasted));
  return invert ? 1 - clamped : clamped;
}
