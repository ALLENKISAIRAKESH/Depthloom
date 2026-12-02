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
  return {
    source: canvas,
    width,
    height,
    name,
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
        const bg = ctx.createRadialGradient(w * 0.5, h * 0.48, 30, w * 0.5, h * 0.5, w * 0.65);
        bg.addColorStop(0, "#19302a");
        bg.addColorStop(0.55, "#0d1616");
        bg.addColorStop(1, "#050708");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        // Soft orbital rings
        ctx.strokeStyle = "rgba(155, 245, 208, 0.25)";
        ctx.lineWidth = 3;
        for (let i = 0; i < 6; i++) {
          ctx.beginPath();
          ctx.ellipse(w * 0.5, h * 0.5, 220 + i * 28, 86 + i * 11, -0.32, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Lit core sphere
        const sphere = ctx.createRadialGradient(w * 0.42, h * 0.39, 18, w * 0.5, h * 0.5, 215);
        sphere.addColorStop(0, "#f4fff9");
        sphere.addColorStop(0.32, "#9bf5d0");
        sphere.addColorStop(0.68, "#2a7562");
        sphere.addColorStop(1, "#091112");
        ctx.fillStyle = sphere;
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.5, 210, 0, Math.PI * 2);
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
        sky.addColorStop(0, "#09131a");
        sky.addColorStop(0.55, "#193742");
        sky.addColorStop(1, "#070a0d");
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);

        // Moon
        const moon = ctx.createRadialGradient(w * 0.72, h * 0.24, 6, w * 0.72, h * 0.24, 92);
        moon.addColorStop(0, "#fffdf5");
        moon.addColorStop(0.45, "#a9d8ff");
        moon.addColorStop(1, "rgba(169, 216, 255, 0)");
        ctx.fillStyle = moon;
        ctx.beginPath();
        ctx.arc(w * 0.72, h * 0.24, 92, 0, Math.PI * 2);
        ctx.fill();

        const layers = [
          { y: 0.48, amp: 90, freq: 0.008, phase: 0.4, color: "#1d3d46" },
          { y: 0.61, amp: 70, freq: 0.011, phase: 1.9, color: "#142a30" },
          { y: 0.75, amp: 52, freq: 0.014, phase: 3.1, color: "#0c181c" },
          { y: 0.87, amp: 28, freq: 0.02, phase: 4.5, color: "#060b0d" },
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
    description: "High-contrast geometric silhouette for typography",
    render: () =>
      makeCanvasSample("sample-signal-bust.png", 760, 920, (ctx, w, h) => {
        const bg = ctx.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, "#0b0f13");
        bg.addColorStop(1, "#18121b");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        // Warm backlight halo
        const halo = ctx.createRadialGradient(w * 0.48, h * 0.38, 30, w * 0.48, h * 0.42, 340);
        halo.addColorStop(0, "#ffe4b5");
        halo.addColorStop(0.35, "#ff9d5c");
        halo.addColorStop(0.7, "#4d2336");
        halo.addColorStop(1, "rgba(18, 12, 20, 0)");
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, w, h);

        // Stylized bust silhouette with rim highlights
        const face = ctx.createLinearGradient(w * 0.3, h * 0.18, w * 0.72, h * 0.75);
        face.addColorStop(0, "#ffe6c7");
        face.addColorStop(0.42, "#c66d4a");
        face.addColorStop(1, "#130f15");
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
