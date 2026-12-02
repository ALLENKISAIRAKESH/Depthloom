# Depthloom

> **Motto:** *Weave images into dimensions.*

Depthloom is a local-first creative studio that transforms images into living, depth-aware glyph compositions directly in your browser using Canvas 2D.

## Live Studio Preview

Captured from the running application (`Studio Mint`, `Noir Halftone`, and `Amber Matrix` presets):

| Studio Mint | Noir Halftone | Amber Matrix |
|---|---|---|
| ![Studio Mint](docs/screenshots/studio-mint.png) | ![Noir Halftone](docs/screenshots/noir-halftone.png) | ![Amber Matrix](docs/screenshots/amber-matrix.png) |

## Features

- **Local-first privacy:** All image decoding, sampling, depth computation, audio/camera modulation, and exports run in browser memory. Nothing is uploaded.
- **Image import & built-in studies:** Drag-and-drop or file picker (`PNG`, `JPG`, `WebP`, `GIF`; up to 20 MB / 36 MP) plus three built-in procedural samples (`Prism Sphere`, `Horizon Ridges`, `Signal Bust`).
- **Typographic Canvas 2D engine:** Pre-sampled glyph grids with `Standard`, `Block`, `Minimal`, `Dots`, and `Custom` ramps, brightness/contrast/invert controls, `Contain`/`Cover` fit, and `Original`, `Mint`, `Amber`, `Ice`, and `Mono` palettes.
- **Depth-aware layers:** Choose `Off` (2D), `Simulated` (local tone/salience heuristic), `Custom` (upload a grayscale depth map), or opt-in `Local AI` (lazy-loaded browser ONNX estimation with automatic fallback), with `3–5` quantized bands and depth preview.
- **Interactive motion & live modulation:** Single `requestAnimationFrame` loop with spring-damped parallax, bounded ripple displacement, `prefers-reduced-motion` support, plus opt-in local audio reactivity and camera tilt.
- **Presets & exports:** 5 curated presets, JSON preset save/load, `1×`/`2×`/`3×` high-resolution PNG export, and 4-second WebM canvas recording.

## Installation & Setup

Requirements: **Node.js 20.19+** or **22.12+**

1. Clone the repository:
   ```bash
   git clone https://github.com/ALLENKISAIRAKESH/Depthloom.git
   cd Depthloom
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```
   Open the local URL printed by Vite (for example, `http://localhost:5173`).

### Verification & Production Build

```bash
npm run typecheck   # TypeScript type-check
npm test            # Vitest unit and UI tests
npm run build       # Production bundle in dist/
npm run preview     # Preview production build locally
npm run test:e2e    # Headless Chrome end-to-end check
```

## Project Structure

```text
.github/workflows/   CI build/test verification & GitHub Pages deployment
docs/screenshots/    Real application captures
public/              Static favicon asset
src/
  app/               Studio shell and state lifecycle
  components/        TopBar, ArtworkStage, ControlRail
  features/
    audio/           Local audio file & opt-in microphone band analyzer
    camera/          Opt-in local webcam parallax tracker
    depth/           DepthProvider interface & optional browser ONNX depth
    image/           File/dimension validation, decode, procedural samples
    interaction/     Bounded pointer field & single-owner rAF controller
    presets/         Curated presets & JSON validation
    renderer/        Sampling, luminance, glyph ramps, Canvas 2D, PNG/WebM export
  hooks/             useReducedMotion
tests/               Vitest unit/UI tests & Playwright Chrome E2E script
```

See [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md) for current boundaries and [AGENTS.md](AGENTS.md) for engineering guidelines.

## License

Released under the **MIT License**. See [LICENSE](LICENSE) for full terms.
