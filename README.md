# Depthloom

**Weave images into dimensions.**

Depthloom is a local-first image-to-glyph playground. It turns a still image into a responsive field of characters, then lets you tune the glyph language, density, contrast and color treatment.

> Status: **early prototype (v0.1.0)**. This is a working first slice, not the complete depth-estimation / 2.5D vision described in the long-term direction.

## What works now

- Load a local image by file picker or drag and drop (PNG, JPG, WebP, GIF; 20 MB limit).
- Render the image as ASCII / block glyphs on a Canvas 2D surface.
- Adjust glyph density, character set, contrast and color treatment.
- Move the pointer over the artwork to create an animated ripple / displacement field.
- Export the current artwork as a PNG.
- Process the selected image in the browser; the app does not upload it to a server.

## Run locally

Requirements: Node.js 20.19+ or 22.12+.

```bash
git clone https://github.com/ALLENKISAIRAKESH/Depthloom.git
cd Depthloom
npm install
npm run dev
```

Open the local URL printed by Vite.

Production build:

```bash
npm run typecheck
npm run build
npm run preview
```

## Current architecture

- React + TypeScript + Vite for the interface and development workflow.
- Canvas 2D for image sampling and glyph rendering.
- Browser object URLs for local image loading and cleanup.
- No backend, account, telemetry, or image upload path.

## Direction

The deeper idea is **Depth-Aware Glyph Physics**: glyphs should behave as points in a layered visual field rather than as a flat character grid. The current pointer field is an interaction prototype, not a depth map.

Planned investigations (not implemented yet):

1. Depth estimation and layered 2.5D parallax.
2. Better edge-aware glyph selection and perceptual tone mapping.
3. Optional camera / hand-tracking input with explicit permission.
4. Audio-reactive fields, saved presets and timeline controls.
5. Higher-resolution rendering and additional export formats.

## Project principles

- Local-first by default. Never upload user images without clear, explicit consent.
- Keep a usable Canvas 2D path before considering GPU acceleration.
- Treat model-based depth as optional progressive enhancement.
- Do not claim accuracy, depth understanding or tracking until measured and implemented.
- Keep the renderer modular and testable.

## License

MIT. See [LICENSE](LICENSE).
