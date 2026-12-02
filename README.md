# Depthloom

> **Motto:** *Weave images into dimensions.*

Depthloom is a local-first, full-viewport interactive ASCII & glyph studio that transforms photos, local videos, and live webcam feeds into living, depth-aware typographic art directly in your browser using Canvas 2D.

## Live Studio Preview

Captured from the running application (`Studio Mint`, `Kinetic Void`, and `Amber Matrix` presets):

| Studio Mint | Kinetic Void | Amber Matrix |
|---|---|---|
| ![Studio Mint](docs/screenshots/studio-mint.png) | ![Kinetic Void](docs/screenshots/noir-halftone.png) | ![Amber Matrix](docs/screenshots/amber-matrix.png) |

## Features

- **Full-viewport pure-black canvas:** Minimal floating bottom-right dock (`+`, `⚙`, `⬇`, `📷`), collapsible frosted-glass settings drawer (`S`), and `H` to hide all UI chrome.
- **Kinetic particle & wave physics:** Radial center-out intro reveal (`Space`), tiered organic character shimmer, continuous breathing flow, close-range pointer repulsion, and click/drag expanding circular shockwaves.
- **Multi-source media:** Multi-image gallery with thumbnail strip (`←` / `→` switching), local video-to-ASCII playback, explicit opt-in live webcam-to-ASCII (`C`), plus three built-in procedural starter studies.
- **Depth-aware layers:** `Off` (2D), `Simulated` (local tone/salience heuristic), `Custom` grayscale depth map upload, and opt-in `Local AI` browser ONNX estimation with automatic fallback.
- **Live audio modulation & exports:** Opt-in local audio file or microphone reactivity, 5 curated presets, JSON preset save/load, `1×`/`2×`/`3×` high-resolution PNG export, and 4-second WebM canvas recording.
- **Local-first privacy:** All image, video, webcam, audio, and export processing stays in browser memory.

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
  app/               Full-viewport studio shell, shortcuts, and media lifecycle
  components/        Collapsible StudioDrawer
  features/
    audio/           Local audio file & opt-in microphone band analyzer
    camera/          Opt-in webcam parallax helpers
    depth/           DepthProvider interface & optional browser ONNX depth
    image/           File/dimension validation, image/video decode, starter samples
    interaction/     Bounded pointer field & single-owner rAF controller
    presets/         Curated presets & JSON validation
    renderer/        Kinetic particle/wave engine, sampling, luminance, PNG/WebM export
  hooks/             useReducedMotion
tests/               Vitest unit/UI tests & Playwright Chrome E2E script
```

See [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md) for current boundaries and [AGENTS.md](AGENTS.md) for engineering guidelines.

## License

Released under the **MIT License**. See [LICENSE](LICENSE).
