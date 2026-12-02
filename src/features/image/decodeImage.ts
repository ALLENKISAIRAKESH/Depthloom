import type { DecodedImage } from "../renderer/types";
import { validateImageDimensions, validateImageFile } from "./validateImage";

function sanitizeDisplayName(name: string): string {
  const cleaned = name.replace(/[^\w.\- ()]/g, "").trim();
  return cleaned.slice(0, 64) || "untitled-image";
}

async function decodeWithImageElement(blob: Blob, name: string): Promise<DecodedImage> {
  const objectUrl = URL.createObjectURL(blob);
  return new Promise<DecodedImage>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const check = validateImageDimensions(img.naturalWidth, img.naturalHeight);
      if (!check.valid) {
        URL.revokeObjectURL(objectUrl);
        reject(new Error(check.error));
        return;
      }
      resolve({
        source: img,
        width: img.naturalWidth,
        height: img.naturalHeight,
        name,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("This image could not be opened. Try another file."));
    };
    img.src = objectUrl;
  });
}

/**
 * Safely validate and decode a local File into a CanvasImageSource with deterministic cleanup.
 */
export async function decodeImageFile(file: File): Promise<DecodedImage> {
  const fileCheck = validateImageFile(file);
  if (!fileCheck.valid) {
    throw new Error(fileCheck.error || "Unsupported image file.");
  }

  const displayName = sanitizeDisplayName(file.name);

  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      const dimCheck = validateImageDimensions(bitmap.width, bitmap.height);
      if (!dimCheck.valid) {
        bitmap.close();
        throw new Error(dimCheck.error);
      }
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        name: displayName,
        cleanup: () => {
          bitmap.close();
        },
      };
    } catch (error) {
      // Fall back to HTMLImageElement for SVG/edge decode quirks unless it was our dimension error
      if (error instanceof Error && error.message.includes("limit")) {
        throw error;
      }
    }
  }

  return decodeWithImageElement(file, displayName);
}
