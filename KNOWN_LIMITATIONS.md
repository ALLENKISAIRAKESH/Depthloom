# Known Limitations

1. **Simulated depth is a local heuristic:** The default `Simulated` depth mode estimates relative layers from smoothed luminance, local edge contrast, and center salience. For explicit depth maps, use `Custom` or the opt-in `Local AI` browser ONNX estimator (which still estimates relative depth, not true 3D geometry).
2. **Local AI depth requires an initial model download:** Selecting `Local AI` and clicking **Download & Estimate Depth** fetches ~28 MB of quantized ONNX weights from jsDelivr/Hugging Face CDN into the browser cache. Image bytes stay local; if offline or blocked, Depthloom falls back to `Simulated`.
3. **Static GIF frames:** Animated GIFs are decoded as a single static frame (first frame) in the Canvas 2D pipeline.
4. **Export ceiling & WebM browser support:** High-resolution PNG export clamps the longest edge to `4096px`. WebM recording relies on `HTMLCanvasElement.captureStream()` and `MediaRecorder` support in the user's browser.
5. **External font fallback:** `src/index.css` requests Google Fonts (`Space Grotesk`, `DM Sans`, `DM Mono`) when online and falls back cleanly to system fonts when offline. Canvas glyphs always use local monospace system fonts (`ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`).
6. **Windows build dependency override:** `package.json` maps `rollup` to `@rollup/wasm-node` via `overrides` so `vite build` runs cleanly on Windows environments where unsigned native `.node` binaries are blocked by Application Control policies.
