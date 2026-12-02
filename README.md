# Depthloom

> **Weave images into dimensions.**

Depthloom is an experimental, browser-based creative studio for transforming images into living typographic compositions. It explores what happens when pixels become glyphs, light becomes texture, and a flat portrait gains a sense of depth and motion.

The central idea is **depth-aware glyph art**: rather than stopping at a static ASCII conversion, Depthloom aims to place character-based visual elements into a layered scene that responds to interaction.

> **Project status:** Early-stage / planning and foundation. The features below describe the intended direction; they are not claims that those features are already implemented.

## Why Depthloom?

Image-to-ASCII tools are fun, but the basic conversion is only the starting point. Depthloom is being designed as a small creative instrument: something people can explore, manipulate, and use to make distinctive visual work.

The project will focus on:

- **Depth as structure** — use image depth estimates, where available, to separate a composition into visual layers.
- **Typography as material** — build images from configurable character sets, density, spacing, and color.
- **Motion with purpose** — let pointer or touch input influence the scene through smooth, stable motion.
- **Creative control** — expose understandable controls and presets instead of hiding everything behind one effect.
- **Graceful fallbacks** — keep a useful 2D experience when optional models or accelerated rendering are unavailable.

## Planned experience

The following capabilities are part of the roadmap, not a statement of current implementation.

| Capability | Intent |
| --- | --- |
| Image import | Load a local image and preview it without uploading it to a server by default. |
| Glyph renderer | Convert image luminance and color into configurable character patterns. |
| Depth-aware composition | Optionally estimate depth and arrange glyphs into layered visual space. |
| Interactive physics | Add restrained pointer/touch response with spring-like motion. |
| Presets | Save and switch between curated visual treatments. |
| Export | Produce still-image exports; investigate video export as a later capability. |
| Accessibility and fallback | Provide keyboard-operable controls, reduced-motion support, and a non-depth fallback. |

## What makes it different?

The intended distinction is the combination of:

1. **A typographic rendering system** rather than a single fixed ASCII filter.
2. **Depth-aware composition** so glyphs can occupy meaningful visual layers.
3. **Interactive motion** designed to preserve the source image's readability.
4. **A creative workflow** with presets and export, not just a one-off demo.

These are product goals, not a claim of being the first project to use ASCII art, depth estimation, or interactive graphics. Similar techniques exist elsewhere; Depthloom's value will depend on the quality of the combined experience and implementation.

## Design principles

- **Local-first by default:** image processing should happen in the browser unless a future feature clearly explains why a remote service is needed.
- **No arbitrary uploads:** never transmit a user's image without clear, informed consent.
- **Progressive enhancement:** the basic renderer must remain useful without optional AI models, camera access, or WebGL features.
- **Performance-aware:** avoid blocking the main thread with expensive per-frame work; measure before optimizing.
- **Honest capabilities:** document what works, what is experimental, and what is planned.
- **Accessible interaction:** support keyboard navigation, visible focus, sensible contrast, and reduced motion.

## Proposed technical direction

The implementation is expected to use a modern TypeScript web stack. Final choices should be validated against the first working prototype rather than adopted just for trend value.

| Area | Direction |
| --- | --- |
| Application | React + TypeScript + Vite |
| Rendering | Canvas 2D baseline; WebGL / Three.js only where it provides a measured benefit |
| Image processing | Browser-side pixel sampling and glyph mapping |
| Depth | Optional, lazily loaded monocular depth estimation with a reliable 2D fallback |
| Interaction | Pointer and touch input with bounded, stable motion |
| Audio | Optional Web Audio API experiments, only after the core visual workflow is solid |
| Testing | Unit tests for image/glyph transforms and browser-level tests for core flows |
| Deployment | Static hosting, with GitHub Pages as an initial option |

Do not add a heavyweight model, tracking library, or rendering dependency until there is a clear user-facing reason and a documented fallback.

## Development roadmap

### Phase 0 — Foundation
- [ ] Define the visual direction and interaction model.
- [ ] Scaffold the application and establish code quality tooling.
- [ ] Implement image import, validation, and safe object-URL cleanup.
- [ ] Build a responsive workspace and a basic 2D glyph renderer.

### Phase 1 — Signature renderer
- [ ] Add adjustable glyph sets, density, contrast, and color mapping.
- [ ] Establish a rendering pipeline that avoids unnecessary allocations.
- [ ] Add depth estimation as an optional enhancement.
- [ ] Build layered composition and subtle parallax.

### Phase 2 — Interaction
- [ ] Add pointer/touch influence with bounded spring-like motion.
- [ ] Respect reduced-motion preferences.
- [ ] Tune for usable performance on integrated graphics and mobile devices.

### Phase 3 — Creative studio
- [ ] Add reusable presets and resettable controls.
- [ ] Add high-quality still-image export.
- [ ] Evaluate video recording and optional audio-reactive modes.

### Phase 4 — Release quality
- [ ] Add automated tests and browser compatibility checks.
- [ ] Document limitations, privacy behavior, and performance expectations.
- [ ] Publish a live demo and usage examples.
- [ ] Add screenshots or a short demo captured from the real application.

## Getting started

The repository is currently a documentation-first project. Application setup instructions will be added when the app scaffold is committed.

For the planned Vite-based application, the expected local workflow will be:

```bash
npm install
npm run dev
```

These commands are prospective until a `package.json` is present.

## Privacy

The intended default is local image processing in the browser. Depthloom should not upload imported images or access a camera/microphone unless a feature explicitly requires it and the user initiates that action. Any future network-dependent capability must document what data leaves the device, why it is needed, and how to opt out.

## Contributing

Contributions, bug reports, and thoughtful feature proposals are welcome.

Before opening a pull request:

1. Read [AGENTS.md](AGENTS.md) for project-wide engineering guidance.
2. Keep changes focused and explain the user-facing problem they solve.
3. Add or update tests for behavior changes.
4. Verify the relevant checks locally and report exactly what was run.
5. Update documentation when behavior, setup, privacy, or limitations change.

For substantial changes, open an issue first to discuss the approach.

## License

Depthloom is licensed under the [MIT License](LICENSE).

Third-party dependencies, models, fonts, and sample assets may have their own licenses and terms. The MIT license for this repository does not automatically relicense those materials.
