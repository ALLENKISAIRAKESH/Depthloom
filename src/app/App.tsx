import { useCallback, useEffect, useRef, useState } from "react";
import { ArtworkStage } from "../components/ArtworkStage";
import { ControlRail } from "../components/ControlRail";
import { TopBar } from "../components/TopBar";
import {
  createAudioFileSession,
  createMicrophoneSession,
  type AudioReactiveSession,
} from "../features/audio/audioReactive";
import {
  createCameraParallaxSession,
  type CameraParallaxSession,
} from "../features/camera/cameraParallax";
import {
  estimateLocalAiDepth,
  type DepthInferenceResult,
  type DepthModelStatus,
} from "../features/depth/depthProvider";
import { decodeImageFile } from "../features/image/decodeImage";
import { BUILT_IN_SAMPLES } from "../features/image/samples";
import {
  CURATED_PRESETS,
  parseSettingsJson,
  serializeSettingsJson,
} from "../features/presets/presets";
import { exportArtworkPng } from "../features/renderer/exportPng";
import { recordCanvasWebm } from "../features/renderer/exportVideo";
import { DEFAULT_SETTINGS, sanitizeSettings } from "../features/renderer/settings";
import type { DecodedImage, ExportScale, RendererSettings } from "../features/renderer/types";
import { useReducedMotion } from "../hooks/useReducedMotion";

export function App() {
  const reducedMotion = useReducedMotion();

  const [image, setImage] = useState<DecodedImage | null>(null);
  const [depthImage, setDepthImage] = useState<DecodedImage | null>(null);
  const [aiInference, setAiInference] = useState<DepthInferenceResult | null>(null);
  const [depthModelStatus, setDepthModelStatus] = useState<DepthModelStatus>("idle");
  const [depthModelMessage, setDepthModelMessage] = useState("");
  const [audioSession, setAudioSession] = useState<AudioReactiveSession | null>(null);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [cameraSession, setCameraSession] = useState<CameraParallaxSession | null>(null);

  const [settings, setSettings] = useState<RendererSettings>(DEFAULT_SETTINGS);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  const imageRef = useRef<DecodedImage | null>(null);
  const depthImageRef = useRef<DecodedImage | null>(null);
  const audioRef = useRef<AudioReactiveSession | null>(null);
  const cameraRef = useRef<CameraParallaxSession | null>(null);

  const replaceImage = useCallback((next: DecodedImage | null) => {
    if (imageRef.current) {
      imageRef.current.cleanup();
    }
    imageRef.current = next;
    setImage(next);
    setAiInference(null);
    setDepthModelStatus("idle");
    setDepthModelMessage("");
  }, []);

  const replaceDepthImage = useCallback((next: DecodedImage | null) => {
    if (depthImageRef.current) {
      depthImageRef.current.cleanup();
    }
    depthImageRef.current = next;
    setDepthImage(next);
  }, []);

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.stop();
      audioRef.current = null;
    }
    setAudioSession(null);
    setAudioPlaying(false);
  }, []);

  const stopCamera = useCallback(() => {
    if (cameraRef.current) {
      cameraRef.current.stop();
      cameraRef.current = null;
    }
    setCameraSession(null);
  }, []);

  useEffect(() => {
    return () => {
      imageRef.current?.cleanup();
      depthImageRef.current?.cleanup();
      audioRef.current?.stop();
      cameraRef.current?.stop();
    };
  }, []);

  const handleSelectFile = useCallback(
    async (file: File) => {
      setLoading(true);
      setError("");
      setStatusMessage("Decoding image locally…");
      try {
        const decoded = await decodeImageFile(file);
        replaceImage(decoded);
        setStatusMessage(`Loaded ${decoded.name} (${decoded.width} by ${decoded.height}).`);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "This image could not be opened. Try another file.";
        setError(message);
        setStatusMessage(message);
      } finally {
        setLoading(false);
      }
    },
    [replaceImage],
  );

  const handleSelectSample = useCallback(
    (sampleId: string) => {
      const sample = BUILT_IN_SAMPLES.find((item) => item.id === sampleId);
      if (!sample) return;
      setError("");
      const decoded = sample.render();
      replaceImage(decoded);
      setStatusMessage(`Loaded sample ${sample.label}.`);
    },
    [replaceImage],
  );

  const handleClearImage = useCallback(() => {
    replaceImage(null);
    stopAudio();
    stopCamera();
    setError("");
    setStatusMessage("Artwork cleared.");
  }, [replaceImage, stopAudio, stopCamera]);

  const handleSelectDepthMap = useCallback(
    async (file: File) => {
      setError("");
      try {
        const decoded = await decodeImageFile(file);
        replaceDepthImage(decoded);
        setSettings((prev) => sanitizeSettings({ ...prev, depthMode: "custom" }));
        setStatusMessage(`Loaded custom depth map ${decoded.name}.`);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Could not load depth map image.";
        setError(message);
      }
    },
    [replaceDepthImage],
  );

  const handleClearDepthMap = useCallback(() => {
    replaceDepthImage(null);
    setStatusMessage("Custom depth map removed; using simulated depth.");
  }, [replaceDepthImage]);

  const handleRunLocalAiDepth = useCallback(async () => {
    if (!image) return;
    setError("");
    setDepthModelStatus("loading");
    setDepthModelMessage("Preparing local depth estimation…");
    try {
      const result = await estimateLocalAiDepth(
        image.source,
        image.width,
        image.height,
        (label) => setDepthModelMessage(label),
      );
      setAiInference(result);
      setDepthModelStatus("ready");
      setDepthModelMessage(`Estimated ${result.width}×${result.height} relative depth map.`);
      setSettings((prev) => sanitizeSettings({ ...prev, depthMode: "ai" }));
      setStatusMessage("Local AI depth estimation ready.");
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Local AI depth failed to load; falling back to simulated depth.";
      setDepthModelStatus("error");
      setDepthModelMessage("Unavailable — using simulated depth fallback.");
      setError(msg);
    }
  }, [image]);

  const handleSelectAudioFile = useCallback(
    async (file: File) => {
      setError("");
      stopAudio();
      try {
        const session = await createAudioFileSession(file);
        audioRef.current = session;
        setAudioSession(session);
        setAudioPlaying(true);
        setStatusMessage(`Audio reactive mode active (${session.sourceLabel}).`);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not start audio reactivity.");
      }
    },
    [stopAudio],
  );

  const handleStartMicAudio = useCallback(async () => {
    setError("");
    stopAudio();
    try {
      const session = await createMicrophoneSession();
      audioRef.current = session;
      setAudioSession(session);
      setAudioPlaying(true);
      setStatusMessage("Live microphone reactivity active.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Microphone access was denied or unavailable.",
      );
    }
  }, [stopAudio]);

  const handleToggleAudioPlay = useCallback(async () => {
    if (!audioRef.current?.togglePlay) return;
    const playing = await audioRef.current.togglePlay();
    setAudioPlaying(playing);
  }, []);

  const handleToggleCamera = useCallback(async () => {
    setError("");
    if (cameraRef.current) {
      stopCamera();
      setStatusMessage("Camera tilt disabled.");
      return;
    }
    try {
      const session = await createCameraParallaxSession();
      cameraRef.current = session;
      setCameraSession(session);
      setStatusMessage("Camera parallax active (local processing only).");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Camera permission was denied or unavailable.",
      );
    }
  }, [stopCamera]);

  const handleUpdateSettings = useCallback((patch: Partial<RendererSettings>) => {
    setActivePresetId(null);
    setSettings((prev) => sanitizeSettings({ ...prev, ...patch }));
  }, []);

  const handleApplyPreset = useCallback((presetId: string) => {
    const preset = CURATED_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    setSettings((prev) => sanitizeSettings({ ...prev, ...preset.settings }));
    setError("");
    setStatusMessage(`Applied preset ${preset.name}.`);
  }, []);

  const handleReset = useCallback(() => {
    setActivePresetId(null);
    setSettings(DEFAULT_SETTINGS);
    setError("");
    setStatusMessage("Restored default studio settings.");
  }, []);

  const handleSaveJson = useCallback(() => {
    const json = serializeSettingsJson(settings);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "depthloom-preset.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusMessage("Saved preset JSON.");
  }, [settings]);

  const handleLoadJson = useCallback(async (file: File) => {
    setError("");
    try {
      const text = await file.text();
      const loaded = parseSettingsJson(text);
      setActivePresetId(null);
      setSettings(loaded);
      setStatusMessage(`Loaded preset settings from ${file.name}.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not read preset JSON.";
      setError(message);
    }
  }, []);

  const handleExportPng = useCallback(
    async (stageWidth: number, stageHeight: number) => {
      if (!image) return;
      setExporting(true);
      setError("");
      setStatusMessage("Exporting PNG artwork…");
      try {
        const result = await exportArtworkPng({
          image,
          depthImage,
          aiInference,
          stageWidth,
          stageHeight,
          settings,
        });
        setStatusMessage(`Exported ${result.filename} (${result.width}×${result.height}).`);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Export failed. Please try again.";
        setError(message);
        setStatusMessage(message);
      } finally {
        setExporting(false);
      }
    },
    [image, depthImage, aiInference, settings],
  );

  const handleRecordWebm = useCallback(
    async (canvas: HTMLCanvasElement) => {
      if (!image) return;
      setRecording(true);
      setError("");
      setStatusMessage("Recording 4-second WebM loop…");
      try {
        const result = await recordCanvasWebm({
          canvas,
          imageName: image.name,
        });
        setStatusMessage(`Recorded ${result.filename}.`);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "WebM recording is not supported here.";
        setError(message);
        setStatusMessage(message);
      } finally {
        setRecording(false);
      }
    },
    [image],
  );

  const handleExportScaleChange = useCallback((scale: ExportScale) => {
    setSettings((prev) => sanitizeSettings({ ...prev, exportScale: scale }));
  }, []);

  return (
    <main id="top" className="app-shell">
      <TopBar />

      <section className="intro">
        <div className="eyebrow">
          DEPTH-AWARE GLYPH STUDIO <span>—</span> LOCAL FIRST
        </div>
        <h1>
          Weave images into <em>dimensions.</em>
        </h1>
        <p>
          Transform pixels into layered typographic compositions with depth parallax, curated
          palettes, audio/camera modulation, and PNG or WebM export.
        </p>
      </section>

      <section className="workspace">
        <ArtworkStage
          image={image}
          depthImage={depthImage}
          aiInference={aiInference}
          audioSession={audioSession}
          cameraSession={cameraSession}
          settings={settings}
          reducedMotion={reducedMotion}
          loading={loading}
          exporting={exporting}
          recording={recording}
          error={error}
          statusMessage={statusMessage}
          onSelectFile={handleSelectFile}
          onSelectSample={handleSelectSample}
          onClearImage={handleClearImage}
          onExportPng={handleExportPng}
          onRecordWebm={handleRecordWebm}
          onExportScaleChange={handleExportScaleChange}
        />

        <ControlRail
          settings={settings}
          activePresetId={activePresetId}
          reducedMotion={reducedMotion}
          hasImage={Boolean(image)}
          depthImage={depthImage}
          depthModelStatus={depthModelStatus}
          depthModelMessage={depthModelMessage}
          audioSession={audioSession}
          audioPlaying={audioPlaying}
          cameraSession={cameraSession}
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
          onToggleCamera={handleToggleCamera}
        />
      </section>

      <footer className="page-footer">
        <span>AN IMAGE IS A WORLD WAITING TO BE REARRANGED.</span>
        <span>
          100% CLIENT-SIDE PROCESSING <span className="footer-star">✳</span>
        </span>
      </footer>
    </main>
  );
}

export default App;
