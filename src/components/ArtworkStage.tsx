import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import type { AudioReactiveSession } from "../features/audio/audioReactive";
import type { CameraParallaxSession } from "../features/camera/cameraParallax";
import { resolveDepthGrid, type DepthInferenceResult } from "../features/depth/depthProvider";
import { BUILT_IN_SAMPLES } from "../features/image/samples";
import { createAnimationController, type AnimationController } from "../features/interaction/animationLoop";
import {
  createPointerFieldState,
  releasePointerTarget,
  stepPointerField,
  updatePointerTarget,
} from "../features/interaction/pointerField";
import { renderGlyphField } from "../features/renderer/renderGlyphs";
import { computeGridMetrics, sampleImageToGrid } from "../features/renderer/sampleImage";
import type {
  DecodedImage,
  DepthGrid,
  ExportScale,
  RendererSettings,
  SampledGrid,
} from "../features/renderer/types";

interface ArtworkStageProps {
  image: DecodedImage | null;
  depthImage: DecodedImage | null;
  aiInference: DepthInferenceResult | null;
  audioSession: AudioReactiveSession | null;
  cameraSession: CameraParallaxSession | null;
  settings: RendererSettings;
  reducedMotion: boolean;
  loading: boolean;
  exporting: boolean;
  recording: boolean;
  error: string;
  statusMessage: string;
  onSelectFile: (file: File) => void;
  onSelectSample: (sampleId: string) => void;
  onClearImage: () => void;
  onExportPng: (stageWidth: number, stageHeight: number) => void;
  onRecordWebm: (canvas: HTMLCanvasElement) => void;
  onExportScaleChange: (scale: ExportScale) => void;
}

export function ArtworkStage({
  image,
  depthImage,
  aiInference,
  audioSession,
  cameraSession,
  settings,
  reducedMotion,
  loading,
  exporting,
  recording,
  error,
  statusMessage,
  onSelectFile,
  onSelectSample,
  onClearImage,
  onExportPng,
  onRecordWebm,
  onExportScaleChange,
}: ArtworkStageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scratchCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const depthScratchRef = useRef<HTMLCanvasElement | null>(null);
  const sampledRef = useRef<SampledGrid | null>(null);
  const depthRef = useRef<DepthGrid | null>(null);
  const pointerRef = useRef(createPointerFieldState());
  const loopRef = useRef<AnimationController | null>(null);
  const dprRef = useRef(1);
  const stageBoundsRef = useRef({ width: 960, height: 600 });

  const [dragging, setDragging] = useState(false);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;
  const audioRef = useRef(audioSession);
  audioRef.current = audioSession;
  const cameraRef = useRef(cameraSession);
  cameraRef.current = cameraSession;
  const recordingRef = useRef(recording);
  recordingRef.current = recording;

  const paintFrame = useCallback((nowMs: number) => {
    const canvas = canvasRef.current;
    const sampled = sampledRef.current;
    if (!canvas || !sampled) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const audioBands = audioRef.current?.sample();
    renderGlyphField(
      ctx,
      sampled,
      depthRef.current,
      settingsRef.current,
      pointerRef.current,
      {
        dpr: dprRef.current,
        timeSeconds: nowMs * 0.001,
        reducedMotion: reducedMotionRef.current,
        audioBands,
      },
    );
  }, []);

  const rebuildSampleAndPaint = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;

    stageBoundsRef.current = { width: bounds.width, height: bounds.height };
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    dprRef.current = dpr;
    const width = Math.max(1, Math.round(bounds.width * dpr));
    const height = Math.max(1, Math.round(bounds.height * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    if (!image) {
      sampledRef.current = null;
      depthRef.current = null;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#070a0d";
        ctx.fillRect(0, 0, width, height);
      }
      return;
    }

    if (!scratchCanvasRef.current) {
      scratchCanvasRef.current = document.createElement("canvas");
    }
    const metrics = computeGridMetrics(width, height, settings.columns);
    const sampled = sampleImageToGrid(
      image,
      metrics,
      settings.fitMode,
      scratchCanvasRef.current,
    );
    sampledRef.current = sampled;

    if (!sampled) return;

    let customDepthPixels: Uint8ClampedArray | null = null;
    if (settings.depthMode === "custom" && depthImage) {
      if (!depthScratchRef.current) {
        depthScratchRef.current = document.createElement("canvas");
      }
      const depthSample = sampleImageToGrid(
        depthImage,
        metrics,
        settings.fitMode,
        depthScratchRef.current,
      );
      customDepthPixels = depthSample?.pixels ?? null;
    }

    depthRef.current = resolveDepthGrid({
      sampled,
      mode: settings.depthMode,
      bandCount: settings.depthBands,
      invert: settings.depthInvert,
      customPixels: customDepthPixels,
      aiInference,
    });

    paintFrame(performance.now());
  }, [
    image,
    depthImage,
    aiInference,
    settings.columns,
    settings.fitMode,
    settings.depthMode,
    settings.depthBands,
    settings.depthInvert,
    paintFrame,
  ]);

  useEffect(() => {
    rebuildSampleAndPaint();
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver(rebuildSampleAndPaint);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [rebuildSampleAndPaint]);

  useEffect(() => {
    paintFrame(performance.now());
  }, [
    settings.glyphSet,
    settings.customRamp,
    settings.contrast,
    settings.brightness,
    settings.invert,
    settings.palette,
    settings.background,
    settings.depthStrength,
    settings.depthPreview,
    settings.motionEnabled,
    settings.motionStrength,
    settings.motionRadius,
    reducedMotion,
    paintFrame,
  ]);

  // Single centralized animation loop lifecycle
  useEffect(() => {
    const controller = createAnimationController((nowMs, dtSeconds) => {
      const currentSettings = settingsRef.current;
      const hasLiveInput =
        Boolean(audioRef.current) || Boolean(cameraRef.current) || recordingRef.current;

      if (!image || (!currentSettings.motionEnabled && !hasLiveInput) || reducedMotionRef.current) {
        return false;
      }

      if (cameraRef.current && !pointerRef.current.active) {
        const vec = cameraRef.current.sample();
        pointerRef.current.targetParallaxX = vec.x;
        pointerRef.current.targetParallaxY = vec.y;
      } else if (recordingRef.current && !pointerRef.current.active) {
        const t = nowMs * 0.0018;
        pointerRef.current.targetParallaxX = Math.sin(t) * 0.65;
        pointerRef.current.targetParallaxY = Math.cos(t * 0.85) * 0.4;
      }

      const moving = stepPointerField(pointerRef.current, dtSeconds);
      paintFrame(nowMs);
      return moving || hasLiveInput;
    });
    loopRef.current = controller;

    if (image && (audioSession || cameraSession || recording) && !reducedMotion) {
      controller.start();
    }

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        controller.stop();
      } else if (image && (audioRef.current || cameraRef.current || recordingRef.current)) {
        controller.start();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      controller.stop();
      loopRef.current = null;
    };
  }, [image, audioSession, cameraSession, recording, reducedMotion, paintFrame]);

  useEffect(() => {
    if (!settings.motionEnabled || reducedMotion) {
      releasePointerTarget(pointerRef.current);
      pointerRef.current.parallaxX = 0;
      pointerRef.current.parallaxY = 0;
      pointerRef.current.energy = 0;
      if (!audioSession && !cameraSession && !recording) {
        loopRef.current?.stop();
      }
      paintFrame(performance.now());
    }
  }, [settings.motionEnabled, reducedMotion, audioSession, cameraSession, recording, paintFrame]);

  const handlePointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!image || !settings.motionEnabled || reducedMotion) return;
    const rect = event.currentTarget.getBoundingClientRect();
    updatePointerTarget(
      pointerRef.current,
      event.clientX - rect.left,
      event.clientY - rect.top,
      rect.width,
      rect.height,
    );
    loopRef.current?.start();
  };

  const handlePointerLeave = () => {
    releasePointerTarget(pointerRef.current);
    if (image && settings.motionEnabled && !reducedMotion) {
      loopRef.current?.start();
    }
  };

  const handleFileInput = (file?: File) => {
    if (file) onSelectFile(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const depthBadge =
    settings.depthMode === "off"
      ? "2D GRID"
      : settings.depthMode === "ai" && aiInference
        ? "LOCAL AI DEPTH"
        : settings.depthMode === "custom" && depthImage
          ? "CUSTOM DEPTH MAP"
          : "SIMULATED DEPTH";

  return (
    <div className="stage-column">
      <div className="stage-toolbar">
        <div className="stage-label">
          <span className="live-dot" aria-hidden="true" />
          CANVAS <span className="muted">/</span>{" "}
          {image ? `${image.name} (${image.width}×${image.height})` : "AWAITING IMAGE"}
          {image && (
            <>
              <span className="muted">·</span>
              <span className="stage-mode-pill">{depthBadge}</span>
            </>
          )}
          {cameraSession && <span className="active-sensor-pill">CAMERA ACTIVE</span>}
          {audioSession && <span className="active-sensor-pill">AUDIO ACTIVE</span>}
        </div>
        <div className="stage-actions">
          <button
            type="button"
            className="text-button"
            onClick={() => fileInputRef.current?.click()}
            disabled={loading || recording}
          >
            ↥ {image ? "Replace" : "Upload"}
          </button>
          {image && (
            <button
              type="button"
              className="text-button"
              onClick={onClearImage}
              disabled={loading || exporting || recording}
            >
              Clear
            </button>
          )}
          <div className="export-group">
            <button
              type="button"
              className={`record-button ${recording ? "is-recording" : ""}`}
              onClick={() => {
                if (canvasRef.current) onRecordWebm(canvasRef.current);
              }}
              disabled={!image || loading || exporting || recording}
              title="Record a 4-second WebM loop of the live canvas"
            >
              {recording ? "● Recording…" : "● WebM"}
            </button>
            <label htmlFor="export-scale" className="visually-hidden">
              Export scale
            </label>
            <select
              id="export-scale"
              className="scale-select"
              value={settings.exportScale}
              onChange={(e) => onExportScaleChange(Number(e.target.value) as ExportScale)}
              aria-label="Export PNG scale"
            >
              <option value={1}>1×</option>
              <option value={2}>2×</option>
              <option value={3}>3×</option>
            </select>
            <button
              type="button"
              className="export-button"
              onClick={() =>
                onExportPng(stageBoundsRef.current.width, stageBoundsRef.current.height)
              }
              disabled={!image || loading || exporting}
            >
              {exporting ? "Exporting…" : "Export PNG"} <span>↗</span>
            </button>
          </div>
        </div>
      </div>

      <div
        className={`canvas-frame ${dragging ? "is-dragging" : ""} ${!image ? "is-empty" : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          handleFileInput(event.dataTransfer.files[0]);
        }}
      >
        <canvas
          ref={canvasRef}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          onPointerCancel={handlePointerLeave}
          aria-label={
            image
              ? `Interactive glyph artwork for ${image.name}`
              : "Artwork canvas awaiting an image"
          }
        />

        {!image && !loading && (
          <div className="empty-state">
            <div className="upload-icon" aria-hidden="true">
              ↥
            </div>
            <h2>Drop an image to begin.</h2>
            <p>Choose a photo from your device or load a built-in study below.</p>
            <div className="empty-actions">
              <button
                type="button"
                className="choose-button"
                onClick={() => fileInputRef.current?.click()}
              >
                Choose an image <span>↗</span>
              </button>
            </div>
            <div className="sample-strip" aria-label="Starter sample compositions">
              <span className="sample-label">TRY A SAMPLE:</span>
              {BUILT_IN_SAMPLES.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  className="sample-chip"
                  onClick={() => onSelectSample(sample.id)}
                  title={sample.description}
                >
                  {sample.label}
                </button>
              ))}
            </div>
            <span className="file-hint">PNG · JPG · WEBP · GIF &nbsp; / &nbsp; MAX 20 MB</span>
          </div>
        )}

        {loading && (
          <div className="loading-overlay" role="status" aria-live="polite">
            <span className="loading-spinner" aria-hidden="true" />
            <span>DECODING IMAGE LOCALLY…</span>
          </div>
        )}

        {dragging && <div className="drop-overlay">DROP TO TRANSFORM</div>}
      </div>

      <div className="stage-footer">
        <span>
          {image
            ? settings.motionEnabled && !reducedMotion
              ? "MOVE POINTER OR TOUCH OVER ARTWORK FOR GLYPH PARALLAX & RIPPLE"
              : "STATIC MODE ACTIVE — POINTER MOTION DISABLED"
            : "YOUR IMAGE STAYS ON THIS DEVICE"}
        </span>
        <span>DEPTHLOOM / CANVAS 2D STUDIO</span>
      </div>

      <p className="visually-hidden" role="status" aria-live="polite">
        {statusMessage}
      </p>
      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}

      <input
        ref={fileInputRef}
        className="visually-hidden"
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        aria-label="Upload source image"
        onChange={(event) => handleFileInput(event.target.files?.[0])}
      />
    </div>
  );
}
