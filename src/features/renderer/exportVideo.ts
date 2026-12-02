import { buildExportFilename } from "./exportPng";

export const DEFAULT_RECORDING_MS = 4000;

export function selectSupportedVideoMimeType(): string | null {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") {
    return null;
  }
  const candidates = [
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
  ];
  return candidates.find((mime) => MediaRecorder.isTypeSupported(mime)) ?? null;
}

export function buildVideoExportFilename(imageName: string): string {
  return buildExportFilename(imageName).replace(/\.png$/, ".webm");
}

/**
 * Record the active artwork canvas directly as a local WebM video clip.
 */
export async function recordCanvasWebm(params: {
  canvas: HTMLCanvasElement;
  imageName: string;
  durationMs?: number;
  fps?: number;
}): Promise<{ filename: string; sizeBytes: number }> {
  const { canvas, imageName, durationMs = DEFAULT_RECORDING_MS, fps = 30 } = params;

  if (typeof canvas.captureStream !== "function") {
    throw new Error("Canvas video recording is not supported in this browser.");
  }

  const mimeType = selectSupportedVideoMimeType();
  if (!mimeType) {
    throw new Error("WebM recording is not supported in this browser.");
  }

  const stream = canvas.captureStream(fps);
  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 4_000_000,
  });

  const completed = new Promise<Blob>((resolve, reject) => {
    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) chunks.push(event.data);
    };
    recorder.onerror = () => reject(new Error("Video recording failed."));
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: mimeType }));
    };
  });

  recorder.start(200);
  await new Promise((resolve) => setTimeout(resolve, durationMs));
  if (recorder.state !== "inactive") {
    recorder.stop();
  }
  stream.getTracks().forEach((track) => track.stop());

  const blob = await completed;
  if (blob.size === 0) {
    throw new Error("Recorded video was empty.");
  }

  const filename = buildVideoExportFilename(imageName);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return { filename, sizeBytes: blob.size };
}
