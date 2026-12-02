import type { DecodedImage } from "../renderer/types";

export interface BuiltInSample {
  id: string;
  label: string;
  description: string;
  render: () => DecodedImage;
}

function makeCanvasSample(
  name: string,
  width: number,
  height: number,
  painter: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): DecodedImage {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    painter(ctx, width, height);
  }
  let previewUrl = "";
  try {
    previewUrl = canvas.toDataURL("image/png");
  } catch {
    previewUrl = "";
  }
  return {
    source: canvas,
    width,
    height,
    name,
    previewUrl,
    cleanup: () => {
      canvas.width = 0;
      canvas.height = 0;
    },
  };
}

/**
 * Local procedural sample compositions so users can explore Depthloom immediately
 * without network requests or third-party assets.
 */
export const BUILT_IN_SAMPLES: BuiltInSample[] = [
  {
    id: "prism-sphere",
    label: "Prism Sphere",
    description: "Sculpted studio sphere with rim lighting",
    render: () =>
      makeCanvasSample("sample-prism-sphere.png", 960, 720, (ctx, w, h) => {
        ctx.fillStyle = "#000000";
        ctx.fillRect(0, 0, w, h);

        // Orbital rings
        ctx.strokeStyle = "rgba(125, 245, 200, 0.55)";
        ctx.lineWidth = 4;
        for (let i = 0; i < 6; i++) {
          ctx.beginPath();
          ctx.ellipse(w * 0.5, h * 0.5, 225 + i * 28, 86 + i * 12, -0.32, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Lit core sphere
        const sphere = ctx.createRadialGradient(w * 0.42, h * 0.39, 18, w * 0.5, h * 0.5, 220);
        sphere.addColorStop(0, "#ffffff");
        sphere.addColorStop(0.32, "#8ef7cd");
        sphere.addColorStop(0.68, "#298374");
        sphere.addColorStop(1, "#060b0b");
        ctx.fillStyle = sphere;
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.5, 215, 0, Math.PI * 2);
        ctx.fill();
      }),
  },
  {
    id: "horizon-ridges",
    label: "Horizon Ridges",
    description: "Layered mountain silhouettes and moonlit mist",
    render: () =>
      makeCanvasSample("sample-horizon-ridges.png", 960, 640, (ctx, w, h) => {
        const sky = ctx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, "#050a10");
        sky.addColorStop(0.55, "#194356");
        sky.addColorStop(1, "#020406");
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);

        // Moon
        const moon = ctx.createRadialGradient(w * 0.72, h * 0.25, 8, w * 0.72, h * 0.25, 105);
        moon.addColorStop(0, "#fffef6");
        moon.addColorStop(0.45, "#9ad4ff");
        moon.addColorStop(1, "rgba(154, 212, 255, 0)");
        ctx.fillStyle = moon;
        ctx.beginPath();
        ctx.arc(w * 0.72, h * 0.25, 105, 0, Math.PI * 2);
        ctx.fill();

        const layers = [
          { y: 0.48, amp: 90, freq: 0.008, phase: 0.4, color: "#3b8ea8" },
          { y: 0.61, amp: 70, freq: 0.011, phase: 1.9, color: "#225a6e" },
          { y: 0.75, amp: 52, freq: 0.014, phase: 3.1, color: "#133540" },
          { y: 0.87, amp: 28, freq: 0.02, phase: 4.5, color: "#09181d" },
        ];
        for (const layer of layers) {
          ctx.fillStyle = layer.color;
          ctx.beginPath();
          ctx.moveTo(0, h);
          for (let x = 0; x <= w; x += 8) {
            const ridge =
              Math.sin(x * layer.freq + layer.phase) * layer.amp +
              Math.cos(x * layer.freq * 2.1 + layer.phase) * (layer.amp * 0.35);
            ctx.lineTo(x, h * layer.y + ridge);
          }
          ctx.lineTo(w, h);
          ctx.closePath();
          ctx.fill();
        }
      }),
  },
  {
    id: "signal-portrait",
    label: "Signal Bust",
    description: "High-contrast warm portrait silhouette",
    render: () =>
      makeCanvasSample("sample-signal-bust.png", 760, 920, (ctx, w, h) => {
        ctx.fillStyle = "#000000";
        ctx.fillRect(0, 0, w, h);

        const halo = ctx.createRadialGradient(w * 0.48, h * 0.38, 30, w * 0.48, h * 0.42, 340);
        halo.addColorStop(0, "#ffe8bf");
        halo.addColorStop(0.35, "#ff8b4a");
        halo.addColorStop(0.7, "#5e2144");
        halo.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, w, h);

        const face = ctx.createLinearGradient(w * 0.3, h * 0.18, w * 0.72, h * 0.75);
        face.addColorStop(0, "#fff0d6");
        face.addColorStop(0.45, "#e07a52");
        face.addColorStop(1, "#1e121e");
        ctx.fillStyle = face;

        ctx.beginPath();
        ctx.ellipse(w * 0.5, h * 0.36, 138, 178, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(w * 0.16, h);
        ctx.quadraticCurveTo(w * 0.24, h * 0.62, w * 0.5, h * 0.6);
        ctx.quadraticCurveTo(w * 0.76, h * 0.62, w * 0.84, h);
        ctx.closePath();
        ctx.fill();
      }),
  },
];
