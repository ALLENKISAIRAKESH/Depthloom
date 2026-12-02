export interface ParallaxVector {
  x: number;
  y: number;
}

/**
 * Compute normalized [-1..1] optical centroid from grayscale/RGBA frame luminance
 * compared against an optional previous frame to emphasize active movement.
 */
export function computeMotionCentroid(
  currentRgba: Uint8ClampedArray,
  previousLuma: Float32Array | null,
  width: number,
  height: number,
): { vector: ParallaxVector; nextLuma: Float32Array } {
  const total = width * height;
  const nextLuma = new Float32Array(total);
  let weightedX = 0;
  let weightedY = 0;
  let totalWeight = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const p = idx * 4;
      const luma =
        (0.2126 * currentRgba[p] + 0.7152 * currentRgba[p + 1] + 0.0722 * currentRgba[p + 2]) /
        255;
      nextLuma[idx] = luma;

      const delta = previousLuma ? Math.abs(luma - previousLuma[idx]) : luma;
      const weight = delta > 0.06 ? delta : 0;
      if (weight > 0) {
        // Mirror horizontally so moving right shifts parallax naturally
        const nx = 1 - (x / Math.max(1, width - 1)) * 2;
        const ny = (y / Math.max(1, height - 1)) * 2 - 1;
        weightedX += nx * weight;
        weightedY += ny * weight;
        totalWeight += weight;
      }
    }
  }

  if (totalWeight <= 0.001) {
    return { vector: { x: 0, y: 0 }, nextLuma };
  }

  return {
    vector: {
      x: Math.min(1, Math.max(-1, (weightedX / totalWeight) * 1.4)),
      y: Math.min(1, Math.max(-1, (weightedY / totalWeight) * 1.4)),
    },
    nextLuma,
  };
}

export interface CameraParallaxSession {
  sample: () => ParallaxVector;
  stop: () => void;
}

/**
 * Start an explicit opt-in local webcam parallax tracker.
 * Processes tiny 32x24 frames strictly in memory; never stores or transmits video.
 */
export async function createCameraParallaxSession(): Promise<CameraParallaxSession> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Camera input is not supported in this browser.");
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: 160, height: 120, facingMode: "user" },
    audio: false,
  });

  const video = document.createElement("video");
  video.srcObject = stream;
  video.muted = true;
  video.playsInline = true;
  await video.play();

  const w = 32;
  const h = 24;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  let prevLuma: Float32Array | null = null;
  let smoothed: ParallaxVector = { x: 0, y: 0 };

  return {
    sample: () => {
      if (!ctx || video.readyState < 2) return smoothed;
      ctx.drawImage(video, 0, 0, w, h);
      const data = ctx.getImageData(0, 0, w, h).data;
      const { vector, nextLuma } = computeMotionCentroid(data, prevLuma, w, h);
      prevLuma = nextLuma;
      smoothed = {
        x: smoothed.x * 0.82 + vector.x * 0.18,
        y: smoothed.y * 0.82 + vector.y * 0.18,
      };
      return smoothed;
    },
    stop: () => {
      video.pause();
      video.srcObject = null;
      stream.getTracks().forEach((track) => track.stop());
      canvas.width = 0;
      canvas.height = 0;
    },
  };
}
