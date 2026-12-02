import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type PointerEvent,
} from "react";
import { StudioDrawer, type GalleryItem } from "../components/StudioDrawer";
import {
  createAudioFileSession,
  createMicrophoneSession,
  type AudioReactiveSession,
} from "../features/audio/audioReactive";
import {
  estimateLocalAiDepth,
  resolveDepthGrid,
  type DepthInferenceResult,
  type DepthModelStatus,
} from "../features/depth/depthProvider";
import { decodeImageFile, decodeVideoFile, type DecodedVideo } from "../features/image/decodeImage";
import { BUILT_IN_SAMPLES } from "../features/image/samples";
import { createAnimationController, type AnimationController } from "../features/interaction/animationLoop";
import {
  createPointerFieldState,
  releasePointerTarget,
  stepPointerField,
  updatePointerTarget,
} from "../features/interaction/pointerField";
import {
  CURATED_PRESETS,
  parseSettingsJson,
  serializeSettingsJson,
} from "../features/presets/presets";
import { exportArtworkPng } from "../features/renderer/exportPng";
import { recordCanvasWebm } from "../features/renderer/exportVideo";
import {
  buildKineticScene,
  buildStreamingKineticScene,
  computeViewportLayout,
  renderKineticFrame,
  spawnRippleWave,
  updateStreamingSceneFromVideo,
  type KineticScene,
} from "../features/renderer/kineticEngine";
import { sampleImageToGrid } from "../features/renderer/sampleImage";
import { DEFAULT_SETTINGS, sanitizeSettings } from "../features/renderer/settings";
import type {
  DecodedImage,
  RendererSettings,
  RippleWave,
  SourceMode,
} from "../features/renderer/types";
import { useReducedMotion } from "../hooks/useReducedMotion";

export function App() {
  const reducedMotion = useReducedMotion();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const scratchCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const depthScratchRef = useRef<HTMLCanvasElement | null>(null);
  const streamScratchRef = useRef<HTMLCanvasElement | null>(null);

  const sceneRef = useRef<KineticScene | null>(null);
  const wavesRef = useRef<RippleWave[]>([]);
  const pointerRef = useRef(createPointerFieldState());
  const loopRef = useRef<AnimationController | null>(null);
  const pointerDownRef = useRef(false);
  const lastDragRef = useRef({ time: 0, x: 0, y: 0 });
  const lastHoverWaveRef = useRef({ time: 0, x: 0, y: 0 });
  const animateIntroRef = useRef(true);

  const [sourceMode, setSourceMode] = useState<SourceMode>("none");
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const [activeImageIndex, setActiveImageIndex] = useState(-1);
  const [depthImage, setDepthImage] = useState<DecodedImage | null>(null);
  const [aiInference, setAiInference] = useState<DepthInferenceResult | null>(null);
  const [depthModelStatus, setDepthModelStatus] = useState<DepthModelStatus>("idle");
  const [depthModelMessage, setDepthModelMessage] = useState("");
  const [audioSession, setAudioSession] = useState<AudioReactiveSession | null>(null);
  const [audioPlaying, setAudioPlaying] = useState(false);

  const [settings, setSettings] = useState<RendererSettings>(DEFAULT_SETTINGS);
  const [activePresetId, setActivePresetId] = useState<string | null>("kinetic-portrait");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [uiHidden, setUiHidden] = useState(false);
  const [toast, setToast] = useState("");
  const [exporting, setExporting] = useState(false);
  const [recording, setRecording] = useState(false);

  const galleryRef = useRef<GalleryItem[]>([]);
  galleryRef.current = gallery;
  const activeVideoRef = useRef<DecodedVideo | null>(null);
  const webcamRef = useRef<{ video: HTMLVideoElement; stream: MediaStream } | null>(null);
  const depthImageRef = useRef<DecodedImage | null>(null);
  const audioRef = useRef<AudioReactiveSession | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const sourceModeRef = useRef(sourceMode);
  sourceModeRef.current = sourceMode;
  const reducedMotionRef = useRef(reducedMotion);
  reducedMotionRef.current = reducedMotion;

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(""), 2600);
  }, []);

  const stopVideoAndWebcam = useCallback(() => {
    if (webcamRef.current) {
      webcamRef.current.stream.getTracks().forEach((t) => t.stop());
      webcamRef.current.video.pause();
      webcamRef.current.video.srcObject = null;
      webcamRef.current = null;
    }
    if (activeVideoRef.current) {
      activeVideoRef.current.cleanup();
      activeVideoRef.current = null;
    }
  }, []);

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.stop();
      audioRef.current = null;
    }
    setAudioSession(null);
    setAudioPlaying(false);
  }, []);

  useEffect(() => {
    return () => {
      stopVideoAndWebcam();
      stopAudio();
      galleryRef.current.forEach((item) => item.decoded.cleanup());
      depthImageRef.current?.cleanup();
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, [stopVideoAndWebcam, stopAudio]);

  const rebuildScene = useCallback(
    (animateIntro: boolean) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      if (canvas.width !== Math.round(vw * dpr) || canvas.height !== Math.round(vh * dpr)) {
        canvas.width = Math.round(vw * dpr);
        canvas.height = Math.round(vh * dpr);
      }
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      const mode = sourceModeRef.current;
      const currentSettings = settingsRef.current;

      if (mode === "image") {
        const item = galleryRef.current[activeImageIndex];
        if (!item) return;
        const decoded = item.decoded;
        const metrics = computeViewportLayout(decoded.width, decoded.height, vw, vh, currentSettings);

        if (!scratchCanvasRef.current) {
          scratchCanvasRef.current = document.createElement("canvas");
        }
        const sampled = sampleImageToGrid(
          decoded,
          metrics,
          currentSettings.fitMode,
          scratchCanvasRef.current,
        );
        if (!sampled) return;

        let customDepthPixels: Uint8ClampedArray | null = null;
        if (currentSettings.depthMode === "custom" && depthImageRef.current) {
          if (!depthScratchRef.current) {
            depthScratchRef.current = document.createElement("canvas");
          }
          const depthSample = sampleImageToGrid(
            depthImageRef.current,
            metrics,
            currentSettings.fitMode,
            depthScratchRef.current,
          );
          customDepthPixels = depthSample?.pixels ?? null;
        }

        const depth = resolveDepthGrid({
          sampled,
          mode: currentSettings.depthMode,
          bandCount: currentSettings.depthBands,
          invert: currentSettings.depthInvert,
          customPixels: customDepthPixels,
          aiInference,
        });

        sceneRef.current = buildKineticScene(
          sampled,
          metrics,
          depth,
          currentSettings,
          animateIntro,
        );
        return;
      }

      if (mode === "video" || mode === "webcam") {
        const video =
          mode === "webcam" ? webcamRef.current?.video : activeVideoRef.current?.video;
        if (!video) return;
        const srcW = video.videoWidth || 640;
        const srcH = video.videoHeight || 480;
        const metrics = computeViewportLayout(srcW, srcH, vw, vh, currentSettings);
        if (!streamScratchRef.current) {
          streamScratchRef.current = document.createElement("canvas");
        }
        streamScratchRef.current.width = metrics.columns;
        streamScratchRef.current.height = metrics.rows;
        sceneRef.current = buildStreamingKineticScene(metrics, animateIntro);
        return;
      }

      sceneRef.current = null;
    },
    [activeImageIndex, aiInference],
  );

  // Rebuild scene on resize or geometry/color/depth setting changes
  useEffect(() => {
    const shouldAnimate = animateIntroRef.current;
    animateIntroRef.current = false;
    rebuildScene(shouldAnimate);
    const onResize = () => rebuildScene(false);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [
    sourceMode,
    activeImageIndex,
    depthImage,
    aiInference,
    settings.fontSize,
    settings.colorBoost,
    settings.cutoff,
    settings.glyphSet,
    settings.customRamp,
    settings.contrast,
    settings.brightness,
    settings.invert,
    settings.fitMode,
    settings.depthMode,
    settings.depthBands,
    settings.depthInvert,
    rebuildScene,
  ]);

  // Continuous kinetic rAF loop
  useEffect(() => {
    const controller = createAnimationController((nowMs, dtSeconds) => {
      const canvas = canvasRef.current;
      if (!canvas) return true;
      const ctx = canvas.getContext("2d");
      if (!ctx) return true;

      stepPointerField(pointerRef.current, dtSeconds);

      const mode = sourceModeRef.current;
      const currentSettings = settingsRef.current;
      const scene = sceneRef.current;

      if (!scene || mode === "none") {
        ctx.fillStyle = "#000000";
        ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
        return true;
      }

      if ((mode === "video" || mode === "webcam") && streamScratchRef.current) {
        const video =
          mode === "webcam" ? webcamRef.current?.video : activeVideoRef.current?.video;
        const scratchCtx = streamScratchRef.current.getContext("2d", {
          willReadFrequently: true,
        });
        if (video && scratchCtx) {
          updateStreamingSceneFromVideo(
            scene,
            video,
            scratchCtx,
            mode === "webcam",
            currentSettings,
          );
        }
      }

      wavesRef.current = renderKineticFrame(
        ctx,
        scene,
        wavesRef.current,
        pointerRef.current,
        currentSettings,
        {
          nowMs,
          reducedMotion: reducedMotionRef.current,
          bandCount: currentSettings.depthBands,
          audioBands: audioRef.current?.sample(),
        },
      );

      return true;
    });

    loopRef.current = controller;
    controller.start();

    const onVisibility = () => {
      if (document.visibilityState === "hidden") controller.stop();
      else controller.start();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      controller.stop();
      loopRef.current = null;
    };
  }, []);

  const selectGalleryIndex = useCallback(
    (index: number, animateIntro = true) => {
      if (index < 0 || index >= galleryRef.current.length) return;
      stopVideoAndWebcam();
      animateIntroRef.current = animateIntro;
      wavesRef.current = [];
      setAiInference(null);
      setDepthModelStatus("idle");
      setDepthModelMessage("");
      setActiveImageIndex(index);
      setSourceMode("image");
    },
    [stopVideoAndWebcam],
  );

  const handleImageFiles = useCallback(
    async (files: FileList | File[] | null) => {
      const list = Array.from(files ?? []).filter(Boolean);
      if (list.length === 0) return;
      try {
        const decodedList = await Promise.all(list.map((file) => decodeImageFile(file)));
        stopVideoAndWebcam();
        const nextGallery = [
          ...galleryRef.current,
          ...decodedList.map((decoded, idx) => ({
            id: `${Date.now()}-${idx}-${decoded.name}`,
            decoded,
          })),
        ];
        const targetIdx = nextGallery.length - 1;
        animateIntroRef.current = true;
        wavesRef.current = [];
        setAiInference(null);
        setDepthModelStatus("idle");
        setDepthModelMessage("");
        setGallery(nextGallery);
        setActiveImageIndex(targetIdx);
        setSourceMode("image");
        showToast(
          nextGallery.length > 1
            ? `${nextGallery.length} images loaded — use ← / → to switch`
            : "Image loaded — move or click anywhere for waves",
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : "This image could not be opened.");
      }
    },
    [stopVideoAndWebcam, showToast],
  );

  const handleSelectSample = useCallback(
    (sampleId: string) => {
      const sample = BUILT_IN_SAMPLES.find((item) => item.id === sampleId);
      if (!sample) return;
      stopVideoAndWebcam();
      const decoded = sample.render();
      const nextGallery = [...galleryRef.current, { id: `${Date.now()}-${sample.id}`, decoded }];
      const targetIdx = nextGallery.length - 1;
      animateIntroRef.current = true;
      wavesRef.current = [];
      setAiInference(null);
      setGallery(nextGallery);
      setActiveImageIndex(targetIdx);
      setSourceMode("image");
      showToast(`${sample.label} loaded — move or click for waves`);
    },
    [stopVideoAndWebcam, showToast],
  );

  const handleVideoFile = useCallback(
    async (file?: File) => {
      if (!file) return;
      try {
        const decoded = await decodeVideoFile(file);
        stopVideoAndWebcam();
        activeVideoRef.current = decoded;
        animateIntroRef.current = true;
        wavesRef.current = [];
        setSourceMode("video");
        showToast("Live video loaded — move or click anywhere for waves");
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Video could not be loaded.");
      }
    },
    [stopVideoAndWebcam, showToast],
  );

  const toggleWebcam = useCallback(async () => {
    if (sourceModeRef.current === "webcam") {
      stopVideoAndWebcam();
      if (galleryRef.current.length > 0 && activeImageIndex >= 0) {
        animateIntroRef.current = false;
        setSourceMode("image");
        showToast("Switched back to image");
      } else {
        setSourceMode("none");
        sceneRef.current = null;
        showToast("Camera stopped");
      }
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      showToast("Webcam access is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      stopVideoAndWebcam();
      const video = document.createElement("video");
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      await new Promise<void>((resolve) => {
        video.onloadedmetadata = () => resolve();
      });
      await video.play();
      webcamRef.current = { video, stream };
      animateIntroRef.current = true;
      wavesRef.current = [];
      setSourceMode("webcam");
      showToast("Live webcam active — move or click anywhere for waves");
    } catch {
      showToast("Camera access denied or unavailable");
    }
  }, [activeImageIndex, stopVideoAndWebcam, showToast]);

  const handleUpdateSettings = useCallback((patch: Partial<RendererSettings>) => {
    setActivePresetId(null);
    setSettings((prev) => sanitizeSettings({ ...prev, ...patch }));
  }, []);

  const handleApplyPreset = useCallback(
    (presetId: string) => {
      const preset = CURATED_PRESETS.find((item) => item.id === presetId);
      if (!preset) return;
      setActivePresetId(preset.id);
      setSettings((prev) => sanitizeSettings({ ...prev, ...preset.settings }));
      showToast(`Preset: ${preset.name}`);
    },
    [showToast],
  );

  const handleReset = useCallback(() => {
    setActivePresetId("kinetic-portrait");
    setSettings(DEFAULT_SETTINGS);
    showToast("Default settings restored");
  }, [showToast]);

  const handleSaveJson = useCallback(() => {
    const json = serializeSettingsJson(settings);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "depthloom-preset.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("Preset JSON saved");
  }, [settings, showToast]);

  const handleLoadJson = useCallback(
    async (file: File) => {
      try {
        const loaded = parseSettingsJson(await file.text());
        setActivePresetId(null);
        setSettings(loaded);
        showToast(`Loaded ${file.name}`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Invalid preset JSON");
      }
    },
    [showToast],
  );

  const handleSelectDepthMap = useCallback(
    async (file: File) => {
      try {
        const decoded = await decodeImageFile(file);
        depthImageRef.current?.cleanup();
        depthImageRef.current = decoded;
        setDepthImage(decoded);
        setSettings((prev) => sanitizeSettings({ ...prev, depthMode: "custom" }));
        showToast(`Loaded depth map ${decoded.name}`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Could not open depth map");
      }
    },
    [showToast],
  );

  const handleClearDepthMap = useCallback(() => {
    depthImageRef.current?.cleanup();
    depthImageRef.current = null;
    setDepthImage(null);
    showToast("Depth map removed");
  }, [showToast]);

  const handleRunLocalAiDepth = useCallback(async () => {
    const item = galleryRef.current[activeImageIndex];
    if (!item) return;
    setDepthModelStatus("loading");
    setDepthModelMessage("Loading browser ONNX model…");
    try {
      const result = await estimateLocalAiDepth(
        item.decoded.source,
        item.decoded.width,
        item.decoded.height,
        (msg) => setDepthModelMessage(msg),
      );
      setAiInference(result);
      setDepthModelStatus("ready");
      setDepthModelMessage(`Depth map ${result.width}×${result.height} ready`);
      setSettings((prev) => sanitizeSettings({ ...prev, depthMode: "ai" }));
      showToast("Local AI depth applied");
    } catch {
      setDepthModelStatus("error");
      setDepthModelMessage("Offline/unavailable — using simulated depth");
      showToast("AI depth unavailable; using simulated depth");
    }
  }, [activeImageIndex, showToast]);

  const handleSelectAudioFile = useCallback(
    async (file: File) => {
      stopAudio();
      try {
        const session = await createAudioFileSession(file);
        audioRef.current = session;
        setAudioSession(session);
        setAudioPlaying(true);
        showToast(`Audio reactive: ${session.sourceLabel}`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Audio failed to start");
      }
    },
    [stopAudio, showToast],
  );

  const handleStartMicAudio = useCallback(async () => {
    stopAudio();
    try {
      const session = await createMicrophoneSession();
      audioRef.current = session;
      setAudioSession(session);
      setAudioPlaying(true);
      showToast("Live microphone modulation active");
    } catch {
      showToast("Microphone access denied or unavailable");
    }
  }, [stopAudio, showToast]);

  const handleToggleAudioPlay = useCallback(async () => {
    if (!audioRef.current?.togglePlay) return;
    setAudioPlaying(await audioRef.current.togglePlay());
  }, []);

  const handleExportPng = useCallback(async () => {
    const item = galleryRef.current[activeImageIndex];
    if (!item || sourceModeRef.current !== "image") {
      showToast("Load an image to export PNG");
      return;
    }
    setExporting(true);
    try {
      const res = await exportArtworkPng({
        image: item.decoded,
        depthImage: depthImageRef.current,
        aiInference,
        stageWidth: window.innerWidth,
        stageHeight: window.innerHeight,
        settings,
      });
      showToast(`Exported ${res.filename} (${res.width}×${res.height})`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "PNG export failed");
    } finally {
      setExporting(false);
    }
  }, [activeImageIndex, aiInference, settings, showToast]);

  const handleRecordWebm = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || sourceModeRef.current === "none") return;
    setRecording(true);
    showToast("Recording 4s WebM loop…");
    try {
      const name = galleryRef.current[activeImageIndex]?.decoded.name ?? "depthloom-live";
      const res = await recordCanvasWebm({ canvas, imageName: name });
      showToast(`Saved ${res.filename}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "WebM recording unsupported");
    } finally {
      setRecording(false);
    }
  }, [activeImageIndex, showToast]);

  const openImagePicker = useCallback(() => {
    if (imageInputRef.current) {
      imageInputRef.current.value = "";
      imageInputRef.current.click();
    }
  }, []);

  const openVideoPicker = useCallback(() => {
    if (videoInputRef.current) {
      videoInputRef.current.value = "";
      videoInputRef.current.click();
    }
  }, []);

  // Global keyboard shortcuts & pointer release
  useEffect(() => {
    const onPointerUp = () => {
      pointerDownRef.current = false;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;

      const key = event.key.toLowerCase();
      if (event.code === "Space" && sourceModeRef.current !== "none") {
        event.preventDefault();
        rebuildScene(true);
      } else if (key === "i") {
        openImagePicker();
      } else if (key === "h") {
        setUiHidden((prev) => {
          const next = !prev;
          if (next) setDrawerOpen(false);
          return next;
        });
      } else if (key === "s") {
        setUiHidden(false);
        setDrawerOpen((prev) => !prev);
      } else if (key === "c") {
        void toggleWebcam();
      } else if (event.key === "ArrowRight" && galleryRef.current.length > 1) {
        selectGalleryIndex((activeImageIndex + 1) % galleryRef.current.length, true);
      } else if (event.key === "ArrowLeft" && galleryRef.current.length > 1) {
        selectGalleryIndex(
          (activeImageIndex - 1 + galleryRef.current.length) % galleryRef.current.length,
          true,
        );
      }
    };

    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [activeImageIndex, openImagePicker, rebuildScene, selectGalleryIndex, toggleWebcam]);

  const handleCanvasPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    pointerDownRef.current = true;
    lastDragRef.current = { time: performance.now(), x: event.clientX, y: event.clientY };
    if (sourceMode !== "none" && settings.waveStrength > 0) {
      spawnRippleWave(
        wavesRef.current,
        event.clientX,
        event.clientY,
        window.innerWidth,
        window.innerHeight,
        settings.waveStrength,
      );
    }
  };

  const handleCanvasPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    updatePointerTarget(
      pointerRef.current,
      event.clientX,
      event.clientY,
      window.innerWidth,
      window.innerHeight,
    );
    if (sourceModeRef.current === "none" || settingsRef.current.waveStrength <= 0) return;

    const now = performance.now();
    if (pointerDownRef.current) {
      const moved = Math.hypot(
        event.clientX - lastDragRef.current.x,
        event.clientY - lastDragRef.current.y,
      );
      if (now - lastDragRef.current.time > 95 && moved > 24) {
        lastDragRef.current = { time: now, x: event.clientX, y: event.clientY };
        spawnRippleWave(
          wavesRef.current,
          event.clientX,
          event.clientY,
          window.innerWidth,
          window.innerHeight,
          settingsRef.current.waveStrength,
        );
      }
      return;
    }

    // Also emit subtle kinetic ripples while moving the pointer across the portrait
    const hoverMoved = Math.hypot(
      event.clientX - lastHoverWaveRef.current.x,
      event.clientY - lastHoverWaveRef.current.y,
    );
    if (now - lastHoverWaveRef.current.time > 130 && hoverMoved > 38) {
      lastHoverWaveRef.current = { time: now, x: event.clientX, y: event.clientY };
      spawnRippleWave(
        wavesRef.current,
        event.clientX,
        event.clientY,
        window.innerWidth,
        window.innerHeight,
        Math.max(5, Math.round(settingsRef.current.waveStrength * 0.55)),
      );
    }
  };

  const handleCanvasPointerLeave = () => {
    releasePointerTarget(pointerRef.current);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const files = Array.from(event.dataTransfer.files || []);
    const images = files.filter((f) => f.type.startsWith("image/"));
    if (images.length > 0) {
      void handleImageFiles(images);
      return;
    }
    const video = files.find((f) => f.type.startsWith("video/"));
    if (video) {
      void handleVideoFile(video);
    }
  };

  return (
    <div
      className="studio-viewport"
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
    >
      <canvas
        ref={canvasRef}
        id="canvas"
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerLeave={handleCanvasPointerLeave}
        aria-label="Interactive depth-aware kinetic glyph canvas"
      />

      {/* Fullscreen Empty State */}
      <div id="emptyState" className={sourceMode !== "none" ? "hidden" : ""}>
        <div className="hero-badge">
          <span className="mint-dot" aria-hidden="true" /> DEPTHLOOM &mdash; WEAVE IMAGES INTO
          DIMENSIONS
        </div>
        <h1>Live Depth-Aware ASCII Studio</h1>
        <p>Drop a photo or video anywhere, or choose an option below</p>
        <div className="empty-actions">
          <button type="button" className="hero-btn" onClick={openImagePicker}>
            + Add Image
          </button>
          <button type="button" className="hero-btn secondary" onClick={() => void toggleWebcam()}>
            Live Webcam
          </button>
          <button type="button" className="hero-btn secondary" onClick={openVideoPicker}>
            Add Video
          </button>
        </div>
        <div className="sample-pills" aria-label="Built-in starter studies">
          {BUILT_IN_SAMPLES.map((sample) => (
            <button
              key={sample.id}
              type="button"
              className="sample-pill"
              onClick={() => handleSelectSample(sample.id)}
              title={sample.description}
            >
              {sample.label}
            </button>
          ))}
        </div>
        <p className="shortcut-caption">
          Click/drag for waves &bull; Space to replay &bull; H to hide UI &bull; S settings
        </p>
      </div>

      {/* Floating Toast Notification */}
      <div id="toast" className={toast ? "show" : ""} role="status" aria-live="polite">
        {toast}
      </div>

      {/* Floating Glass Control Drawer */}
      <StudioDrawer
        open={drawerOpen && !uiHidden}
        sourceMode={sourceMode}
        gallery={gallery}
        activeImageIndex={activeImageIndex}
        settings={settings}
        activePresetId={activePresetId}
        reducedMotion={reducedMotion}
        depthImage={depthImage}
        depthModelStatus={depthModelStatus}
        depthModelMessage={depthModelMessage}
        audioSession={audioSession}
        audioPlaying={audioPlaying}
        exporting={exporting}
        recording={recording}
        onOpenImagePicker={openImagePicker}
        onOpenVideoPicker={openVideoPicker}
        onSelectGalleryIndex={(idx) => selectGalleryIndex(idx, true)}
        onUpdate={handleUpdateSettings}
        onApplyPreset={handleApplyPreset}
        onReset={handleReset}
        onSaveJson={handleSaveJson}
        onLoadJson={handleLoadJson}
        onSelectDepthMap={handleSelectDepthMap}
        onClearDepthMap={handleClearDepthMap}
        onRunLocalAiDepth={handleRunLocalAiDepth}
        onSelectAudioFile={handleSelectAudioFile}
        onStartMicAudio={handleStartMicAudio}
        onToggleAudioPlay={handleToggleAudioPlay}
        onStopAudio={stopAudio}
        onReplayIntro={() => rebuildScene(true)}
        onToggleHideUi={() => {
          setUiHidden(true);
          setDrawerOpen(false);
        }}
        onExportPng={handleExportPng}
        onRecordWebm={handleRecordWebm}
      />

      {/* Minimal Bottom-Right Corner Dock */}
      <div id="cornerControls" className={uiHidden ? "hidden" : ""}>
        <button
          type="button"
          id="camBtn"
          className={`icon-btn small ${sourceMode === "webcam" ? "active" : ""}`}
          title="Toggle Live Webcam (C)"
          aria-label="Toggle Live Webcam"
          onClick={() => void toggleWebcam()}
        >
          &#128247;
        </button>
        <button
          type="button"
          id="quickExportBtn"
          className="icon-btn small"
          title="Export PNG"
          aria-label="Export PNG"
          disabled={sourceMode !== "image" || exporting}
          onClick={() => void handleExportPng()}
        >
          &#8681;
        </button>
        <button
          type="button"
          id="settingsToggle"
          className={`icon-btn small ${drawerOpen ? "active" : ""}`}
          title="Settings (S)"
          aria-label="Toggle Studio Settings"
          onClick={() => setDrawerOpen((prev) => !prev)}
        >
          &#9881;
        </button>
        <button
          type="button"
          id="uploadBtn"
          className="icon-btn"
          title="Add Image (I)"
          aria-label="Add Image"
          onClick={openImagePicker}
        >
          +
        </button>
      </div>

      {/* Dedicated Image & Video File Pickers */}
      <input
        ref={imageInputRef}
        id="imageInput"
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        multiple
        hidden
        aria-label="Upload source image"
        onChange={(e) => void handleImageFiles(e.target.files)}
      />
      <input
        ref={videoInputRef}
        id="videoInput"
        type="file"
        accept="video/*"
        hidden
        aria-label="Upload local video"
        onChange={(e) => void handleVideoFile(e.target.files?.[0])}
      />
    </div>
  );
}

export default App;
