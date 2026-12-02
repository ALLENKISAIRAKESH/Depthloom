import type { DecodedImage } from "../renderer/types";
import { validateImageDimensions, validateImageFile } from "./validateImage";

function sanitizeDisplayName(name: string): string {
  const cleaned = name.replace(/[^\w.\- ()]/g, "").trim();
  return cleaned.slice(0, 64) || "untitled-image";
}

/**
 * Safely validate and decode a local File into a CanvasImageSource + preview URL.
 */
export async function decodeImageFile(file: File): Promise<DecodedImage> {
  const fileCheck = validateImageFile(file);
  if (!fileCheck.valid) {
    throw new Error(fileCheck.error || "Unsupported image file.");
  }

  const displayName = sanitizeDisplayName(file.name);
  const previewUrl = URL.createObjectURL(file);

  return new Promise<DecodedImage>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const check = validateImageDimensions(img.naturalWidth, img.naturalHeight);
      if (!check.valid) {
        URL.revokeObjectURL(previewUrl);
        reject(new Error(check.error));
        return;
      }
      resolve({
        source: img,
        width: img.naturalWidth,
        height: img.naturalHeight,
        name: displayName,
        previewUrl,
        cleanup: () => URL.revokeObjectURL(previewUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(previewUrl);
      reject(new Error("This image could not be opened. Try another file."));
    };
    img.src = previewUrl;
  });
}

export interface DecodedVideo {
  video: HTMLVideoElement;
  width: number;
  height: number;
  name: string;
  cleanup: () => void;
}

/**
 * Validate and load a local video file for real-time ASCII frame playback.
 */
export async function decodeVideoFile(file: File): Promise<DecodedVideo> {
  if (!file || !file.type.startsWith("video/")) {
    throw new Error("Choose a supported video file (MP4, WebM, or MOV).");
  }
  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.src = objectUrl;

  await new Promise<void>((resolve, reject) => {
    video.onloadedmetadata = () => resolve();
    video.onerror = () => reject(new Error("This video could not be decoded in your browser."));
  });

  await video.play();

  return {
    video,
    width: video.videoWidth || 640,
    height: video.videoHeight || 480,
    name: sanitizeDisplayName(file.name),
    cleanup: () => {
      video.pause();
      video.src = "";
      URL.revokeObjectURL(objectUrl);
    },
  };
}
