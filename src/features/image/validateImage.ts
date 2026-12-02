export const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB
export const MAX_IMAGE_DIMENSION = 8192;
export const MAX_IMAGE_PIXELS = 36_000_000; // 36 MP

export const SUPPORTED_IMAGE_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

const EXTENSION_TO_MIME: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
};

export interface ImageValidationResult {
  valid: boolean;
  error?: string;
  normalizedMime?: string;
}

/**
 * Validate a user-selected image file before decoding.
 * Does not trust extension alone when MIME type is provided.
 */
export function validateImageFile(file: Pick<File, "name" | "size" | "type">): ImageValidationResult {
  if (!file || typeof file.name !== "string") {
    return { valid: false, error: "No image file was provided." };
  }

  if (file.size <= 0) {
    return { valid: false, error: "This file is empty. Choose a valid PNG, JPG, WebP, or GIF." };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: "That image is larger than 20 MB. Choose a smaller file.",
    };
  }

  const rawMime = (file.type || "").trim().toLowerCase();
  if (rawMime) {
    if (!SUPPORTED_IMAGE_MIME_TYPES.has(rawMime)) {
      return {
        valid: false,
        error: "This file type isn’t supported. Try PNG, JPG, WebP, or GIF.",
      };
    }
    return { valid: true, normalizedMime: rawMime };
  }

  // Fallback only when browser omits MIME type (e.g., certain OS drag/drop sources)
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const fallbackMime = EXTENSION_TO_MIME[ext];
  if (!fallbackMime) {
    return {
      valid: false,
      error: "This file type isn’t supported. Try PNG, JPG, WebP, or GIF.",
    };
  }

  return { valid: true, normalizedMime: fallbackMime };
}

/**
 * Validate decoded pixel dimensions against safe browser canvas limits.
 */
export function validateImageDimensions(width: number, height: number): ImageValidationResult {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { valid: false, error: "This image could not be decoded. Try another file." };
  }

  if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION) {
    return {
      valid: false,
      error: `Image dimensions exceed the ${MAX_IMAGE_DIMENSION}px limit.`,
    };
  }

  if (width * height > MAX_IMAGE_PIXELS) {
    return {
      valid: false,
      error: "Image exceeds the 36 megapixel safety limit. Try a smaller resolution.",
    };
  }

  return { valid: true };
}
