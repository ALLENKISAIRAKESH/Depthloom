# AGENTS.md — Depthloom engineering guide

This file is the source of truth for coding agents and contributors working in this repository. Follow it before making changes.

## 1. Product intent

Depthloom is a browser-based creative studio for turning images into living typographic compositions.

The long-term differentiator is **depth-aware glyph art**: glyphs should form a readable image while gaining layered depth and restrained, user-driven motion. Do not reduce the product to a generic ASCII filter with decorative effects.

The repository implements the local-first Canvas 2D creative studio (image import, glyph rendering, depth-aware parallax, presets, audio/camera modulation, and PNG/WebM export). Keep documentation accurate as capabilities evolve.

## 2. Non-negotiable principles

- **Build a working vertical slice first.** Prioritize image import → 2D glyph rendering → responsive controls → still export before adding AI, audio, camera, or complex 3D.
- **Local-first privacy.** Process user images in the browser by default. Do not upload, persist, or transmit image data without an explicit user-facing reason and informed consent.
- **Progressive enhancement.** The core experience must work without depth models, camera/microphone permissions, WebGL, or network access after the app is loaded.
- **Performance before spectacle.** Avoid expensive work in React render cycles and avoid per-frame allocations. Profile before adding optimization complexity.
- **Honest communication.** Never invent benchmarks, model accuracy, browser support, screenshots, or completed features. Label experimental and planned behavior clearly.
- **Accessible by default.** Keyboard access, visible focus, semantic controls, sufficient contrast, and reduced-motion support are required.
- **Respect licenses.** Verify the license of every third-party library, model, font, texture, and sample asset. Do not copy code or assets from the original inspiration project unless its license explicitly permits the intended use.

## 3. Architecture direction

Use these as defaults, not as excuses to add dependencies prematurely:

- Application: React, TypeScript, Vite.
- Rendering baseline: Canvas 2D.
- Optional accelerated rendering: WebGL or Three.js only when the feature benefits measurably.
- Image pipeline: explicit stages for loading, normalization, sampling, glyph mapping, compositing, and export.
- Depth estimation: optional and lazy-loaded; the renderer must have a useful 2D fallback.
- Interaction: pointer/touch input with bounded forces and stable spring-damper behavior.
- Testing: unit tests for deterministic transforms plus browser tests for primary user journeys.

Keep rendering logic separate from UI components. Prefer small typed modules with explicit inputs and outputs. Avoid a monolithic component or a global mutable state bag.

## 4. Suggested project boundaries

As the application is scaffolded, prefer clear boundaries similar to:

- `src/app/` — application shell and route-level composition.
- `src/components/` — reusable UI components.
- `src/features/import/` — image selection, validation, decoding, and lifecycle.
- `src/features/renderer/` — glyph mapping and render orchestration.
- `src/features/depth/` — optional depth provider and depth-map processing.
- `src/features/interaction/` — pointer/touch state and motion simulation.
- `src/features/export/` — image export and later recording.
- `src/lib/` — shared utilities with no feature-specific UI.
- `src/styles/` — tokens, global styles, and themes.
- `tests/` — unit and browser-level tests.

Do not create empty folders just to match this proposal. Introduce boundaries when code exists to justify them.

## 5. Rendering and performance rules

- Keep the Canvas 2D renderer as the baseline implementation.
- Use `requestAnimationFrame` for animation and cancel it when the view is inactive or unmounted.
- Resize canvases using device pixel ratio while applying a documented cap to prevent excessive memory use.
- Avoid reading pixels from a canvas more often than necessary.
- Reuse typed arrays and buffers in hot paths where practical.
- Debounce or schedule expensive image recomputation when controls change rapidly.
- Do not run image processing synchronously on every React render.
- Consider a Web Worker for expensive CPU-bound processing once profiling demonstrates main-thread contention.
- Make quality/performance controls understandable to users.
- Provide a static or reduced-motion mode.

## 6. Image and browser safety

- Validate file type and size before decoding; do not trust file extensions alone.
- Handle decode failures and unsupported formats with clear messages.
- Revoke object URLs when no longer needed.
- Do not use `eval`, `new Function`, or execute imported file content.
- Do not silently request camera, microphone, or screen permissions.
- Do not persist user images in local storage or IndexedDB unless the feature is explicit and documented.
- Avoid sending source images to third-party services.
- Treat imported metadata and filenames as untrusted input.

## 7. Depth and motion rules

- Depth estimation must be optional and isolated behind a provider interface.
- Lazy-load model code and weights; explain download size and processing requirements before activation.
- Provide a clear fallback when model loading or inference fails.
- Never imply estimated depth is ground-truth geometry.
- Clamp interaction forces and displacement to avoid unstable motion.
- Preserve the composition's legibility; motion should enhance, not destroy, the image.
- Respect `prefers-reduced-motion` and provide an in-app motion toggle.

## 8. UI and visual design

- Treat the workspace as a creative tool, not a generic SaaS dashboard.
- Keep the canvas/artwork visually dominant.
- Group controls by task: source, typography, depth, motion, and export.
- Use clear labels and sensible defaults; do not rely on icon-only controls without accessible names.
- Provide reset actions and visible feedback for expensive operations.
- Make the layout usable on narrow screens as well as desktop.
- Avoid gratuitous gradients, glass effects, and animations that compete with the artwork.

## 9. Code quality

- Use strict TypeScript; avoid `any` unless there is a documented boundary reason.
- Keep functions focused and name them by intent.
- Handle errors at boundaries and present actionable user messages.
- Avoid unnecessary dependencies; justify additions in the pull request.
- Do not commit secrets, API keys, personal data, generated user images, or large model weights.
- Keep configuration and environment variables documented in `.env.example` when needed.
- Use semantic HTML and avoid custom controls when native elements are sufficient.

## 10. Tests and validation

For each change, run the checks that exist in the repository and report the exact commands and outcomes.

As the app is introduced, establish at least:

- Unit tests for image sampling, luminance/color mapping, glyph selection, and parameter boundaries.
- Tests for invalid files, failed decoding, and cleanup behavior.
- Tests for renderer resize and export dimensions.
- Browser tests for import, adjustment, reset, and export flows.
- A production build check.

Do not say tests pass unless they were actually run. If a check cannot run, state why.

## 11. Git and contribution workflow

- Use small, descriptive commits.
- Keep changes focused; do not reformat unrelated files.
- Update documentation whenever setup, behavior, privacy, limitations, or dependencies change.
- Include screenshots or recordings only when captured from the actual current application.
- Do not add badges, coverage percentages, performance numbers, or deployment links unless they are real and verified.
- For significant product or architecture decisions, record the rationale in the relevant documentation or an ADR.

## 12. Definition of done

A change is complete only when:

1. The requested behavior is implemented, not merely represented in the UI.
2. Loading, empty, error, and fallback states are handled.
3. Keyboard and reduced-motion behavior are considered.
4. Relevant tests and build checks have been run, with results reported accurately.
5. Documentation and privacy notes match actual behavior.
6. No unrelated files, secrets, or unlicensed assets are included.
