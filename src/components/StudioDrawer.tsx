import { useRef, type ChangeEvent } from "react";
import type { AudioReactiveSession } from "../features/audio/audioReactive";
import { LOCAL_AI_ESTIMATED_MB, type DepthModelStatus } from "../features/depth/depthProvider";
import { CURATED_PRESETS } from "../features/presets/presets";
import { GLYPH_SET_LABELS } from "../features/renderer/glyphRamp";
import { SETTINGS_LIMITS } from "../features/renderer/settings";
import type {
  BackgroundMode,
  DecodedImage,
  DepthMode,
  ExportScale,
  FitMode,
  GlyphSetId,
  PaletteId,
  RendererSettings,
  SourceMode,
} from "../features/renderer/types";

export interface GalleryItem {
  id: string;
  decoded: DecodedImage;
}

interface StudioDrawerProps {
  open: boolean;
  sourceMode: SourceMode;
  gallery: GalleryItem[];
  activeImageIndex: number;
  settings: RendererSettings;
  activePresetId: string | null;
  reducedMotion: boolean;
  depthImage: DecodedImage | null;
  depthModelStatus: DepthModelStatus;
  depthModelMessage: string;
  audioSession: AudioReactiveSession | null;
  audioPlaying: boolean;
  exporting: boolean;
  recording: boolean;
  onOpenImagePicker: () => void;
  onOpenVideoPicker: () => void;
  onSelectGalleryIndex: (index: number) => void;
  onUpdate: (patch: Partial<RendererSettings>) => void;
  onApplyPreset: (presetId: string) => void;
  onReset: () => void;
  onSaveJson: () => void;
  onLoadJson: (file: File) => void;
  onSelectDepthMap: (file: File) => void;
  onClearDepthMap: () => void;
  onRunLocalAiDepth: () => void;
  onSelectAudioFile: (file: File) => void;
  onStartMicAudio: () => void;
  onToggleAudioPlay: () => void;
  onStopAudio: () => void;
  onReplayIntro: () => void;
  onToggleHideUi: () => void;
  onExportPng: () => void;
  onRecordWebm: () => void;
}

const PALETTES: { id: PaletteId; label: string }[] = [
  { id: "original", label: "Original" },
  { id: "mint", label: "Mint" },
  { id: "amber", label: "Amber" },
  { id: "ice", label: "Ice" },
  { id: "mono", label: "Mono" },
];

export function StudioDrawer({
  open,
  sourceMode,
  gallery,
  activeImageIndex,
  settings,
  activePresetId,
  reducedMotion,
  depthImage,
  depthModelStatus,
  depthModelMessage,
  audioSession,
  audioPlaying,
  exporting,
  recording,
  onOpenImagePicker,
  onOpenVideoPicker,
  onSelectGalleryIndex,
  onUpdate,
  onApplyPreset,
  onReset,
  onSaveJson,
  onLoadJson,
  onSelectDepthMap,
  onClearDepthMap,
  onRunLocalAiDepth,
  onSelectAudioFile,
  onStartMicAudio,
  onToggleAudioPlay,
  onStopAudio,
  onReplayIntro,
  onToggleHideUi,
  onExportPng,
  onRecordWebm,
}: StudioDrawerProps) {
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const depthInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

  const activeItem =
    activeImageIndex >= 0 && activeImageIndex < gallery.length ? gallery[activeImageIndex] : null;
  const hasSource = sourceMode !== "none";

  const handleJsonChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) onLoadJson(file);
    event.target.value = "";
  };

  const handleDepthChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) onSelectDepthMap(file);
    event.target.value = "";
  };

  const handleAudioChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) onSelectAudioFile(file);
    event.target.value = "";
  };

  return (
    <aside
      id="panel"
      className={open ? "open" : ""}
      aria-label="Depthloom studio controls"
      aria-hidden={!open}
    >
      {/* Source Preview & Gallery */}
      <div className="image-section">
        <div className="drawer-brand">
          <span className="drawer-title">
            <span className="mint-dot" aria-hidden="true" /> depthloom.
          </span>
          <button type="button" className="mini-link" onClick={onReset}>
            Reset
          </button>
        </div>

        <button
          type="button"
          className="preview-box"
          onClick={onOpenImagePicker}
          title="Click to add image(s)"
        >
          {activeItem?.decoded.previewUrl ? (
            <img src={activeItem.decoded.previewUrl} alt={activeItem.decoded.name} />
          ) : (
            <span className="preview-placeholder">+ Click to Add Image</span>
          )}
        </button>

        {gallery.length > 1 && (
          <div className="thumb-strip" role="list" aria-label="Uploaded image gallery">
            {gallery.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                className={`thumb-item ${
                  idx === activeImageIndex && sourceMode === "image" ? "active" : ""
                }`}
                onClick={() => onSelectGalleryIndex(idx)}
                title={item.decoded.name}
                aria-label={`Switch to ${item.decoded.name}`}
              >
                <img src={item.decoded.previewUrl} alt={item.decoded.name} />
              </button>
            ))}
          </div>
        )}

        <div className="btn-row">
          <button type="button" className="btn primary" onClick={onOpenImagePicker}>
            + Add Image
          </button>
          <button type="button" className="btn" onClick={onOpenVideoPicker}>
            Add Video
          </button>
        </div>
      </div>

      {/* Presets */}
      <div className="drawer-section">
        <div className="control-header">
          <span>Presets</span>
          <span className="inline-links">
            <button type="button" className="mini-link" onClick={onSaveJson}>
              Save
            </button>
            <button
              type="button"
              className="mini-link"
              onClick={() => jsonInputRef.current?.click()}
            >
              Load
            </button>
          </span>
        </div>
        <div className="preset-grid">
          {CURATED_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`chip ${activePresetId === preset.id ? "selected" : ""}`}
              onClick={() => onApplyPreset(preset.id)}
              aria-pressed={activePresetId === preset.id}
              title={preset.description}
            >
              {preset.name}
            </button>
          ))}
        </div>
        <input
          ref={jsonInputRef}
          type="file"
          accept="application/json,.json"
          className="visually-hidden"
          aria-label="Load preset JSON"
          onChange={handleJsonChange}
        />
      </div>

      {/* Kinetic Physics Sliders */}
      <div className="control">
        <div className="control-header">
          <label htmlFor="sizeSlider">Character Size</label>
          <output htmlFor="sizeSlider">{settings.fontSize}px</output>
        </div>
        <input
          id="sizeSlider"
          type="range"
          min={SETTINGS_LIMITS.fontSize.min}
          max={SETTINGS_LIMITS.fontSize.max}
          step={SETTINGS_LIMITS.fontSize.step}
          value={settings.fontSize}
          onChange={(e) => onUpdate({ fontSize: Number(e.target.value) })}
        />
      </div>

      <div className="control">
        <div className="control-header">
          <label htmlFor="shimmerSlider">Live Shimmer</label>
          <output htmlFor="shimmerSlider">{Math.round(settings.liveShimmer * 100)}%</output>
        </div>
        <input
          id="shimmerSlider"
          type="range"
          min={0}
          max={100}
          step={5}
          value={Math.round(settings.liveShimmer * 100)}
          onChange={(e) => onUpdate({ liveShimmer: Number(e.target.value) / 100 })}
        />
      </div>

      <div className="control">
        <div className="control-header">
          <label htmlFor="flowSlider">Live Flow / Breathing</label>
          <output htmlFor="flowSlider">{settings.liveFlow.toFixed(1)}</output>
        </div>
        <input
          id="flowSlider"
          type="range"
          min={SETTINGS_LIMITS.liveFlow.min}
          max={SETTINGS_LIMITS.liveFlow.max}
          step={SETTINGS_LIMITS.liveFlow.step}
          value={settings.liveFlow}
          onChange={(e) => onUpdate({ liveFlow: Number(e.target.value) })}
        />
      </div>

      <div className="control">
        <div className="control-header">
          <label htmlFor="strengthSlider">Click Wave Strength</label>
          <output htmlFor="strengthSlider">{settings.waveStrength}</output>
        </div>
        <input
          id="strengthSlider"
          type="range"
          min={SETTINGS_LIMITS.waveStrength.min}
          max={SETTINGS_LIMITS.waveStrength.max}
          step={SETTINGS_LIMITS.waveStrength.step}
          value={settings.waveStrength}
          onChange={(e) => onUpdate({ waveStrength: Number(e.target.value) })}
        />
      </div>

      <div className="control">
        <div className="control-header">
          <label htmlFor="boostSlider">Color Boost</label>
          <output htmlFor="boostSlider">{settings.colorBoost.toFixed(2)}×</output>
        </div>
        <input
          id="boostSlider"
          type="range"
          min={SETTINGS_LIMITS.colorBoost.min}
          max={SETTINGS_LIMITS.colorBoost.max}
          step={SETTINGS_LIMITS.colorBoost.step}
          value={settings.colorBoost}
          onChange={(e) => onUpdate({ colorBoost: Number(e.target.value) })}
        />
      </div>

      <div className="control">
        <div className="control-header">
          <label htmlFor="cutoffSlider">Background Cutoff</label>
          <output htmlFor="cutoffSlider">{settings.cutoff}</output>
        </div>
        <input
          id="cutoffSlider"
          type="range"
          min={SETTINGS_LIMITS.cutoff.min}
          max={SETTINGS_LIMITS.cutoff.max}
          step={SETTINGS_LIMITS.cutoff.step}
          value={settings.cutoff}
          onChange={(e) => onUpdate({ cutoff: Number(e.target.value) })}
        />
      </div>

      {/* Character & Palette */}
      <div className="drawer-section">
        <div className="control">
          <label htmlFor="glyph-set" className="control-label">
            Character Language
          </label>
          <select
            id="glyph-set"
            value={settings.glyphSet}
            onChange={(e) => onUpdate({ glyphSet: e.target.value as GlyphSetId })}
          >
            {(Object.keys(GLYPH_SET_LABELS) as GlyphSetId[]).map((key) => (
              <option key={key} value={key}>
                {GLYPH_SET_LABELS[key]}
              </option>
            ))}
          </select>
        </div>

        {settings.glyphSet === "custom" && (
          <div className="control">
            <label htmlFor="custom-ramp" className="control-label">
              Custom Ramp (dark → light)
            </label>
            <input
              id="custom-ramp"
              type="text"
              className="text-input"
              maxLength={96}
              value={settings.customRamp}
              onChange={(e) => onUpdate({ customRamp: e.target.value })}
            />
          </div>
        )}

        <div className="palette-row" role="group" aria-label="Color palette">
          {PALETTES.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`chip ${settings.palette === item.id ? "selected" : ""}`}
              onClick={() => onUpdate({ palette: item.id })}
              aria-pressed={settings.palette === item.id}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="split-row">
          <select
            aria-label="Aspect fit"
            value={settings.fitMode}
            onChange={(e) => onUpdate({ fitMode: e.target.value as FitMode })}
          >
            <option value="contain">Fit: Contain</option>
            <option value="cover">Fit: Cover</option>
          </select>
          <select
            aria-label="Canvas background"
            value={settings.background}
            onChange={(e) => onUpdate({ background: e.target.value as BackgroundMode })}
          >
            <option value="void">BG: Pure Black</option>
            <option value="darkroom">BG: Darkroom</option>
            <option value="transparent">BG: Transparent</option>
          </select>
        </div>
      </div>

      {/* Depth & Audio */}
      <div className="drawer-section">
        <div className="control">
          <label htmlFor="depth-mode" className="control-label">
            Depth Layer Source
          </label>
          <select
            id="depth-mode"
            value={settings.depthMode}
            onChange={(e) => onUpdate({ depthMode: e.target.value as DepthMode })}
          >
            <option value="off">Off — flat 2D</option>
            <option value="simulated">Simulated — tone & salience</option>
            <option value="custom">Custom — grayscale depth map</option>
            <option value="ai">Local AI — browser ONNX</option>
          </select>
        </div>

        {settings.depthMode === "custom" && (
          <div className="btn-row">
            <button
              type="button"
              className="btn"
              onClick={() => depthInputRef.current?.click()}
            >
              {depthImage ? `Map: ${depthImage.name}` : "Upload Depth Map"}
            </button>
            {depthImage && (
              <button type="button" className="mini-link" onClick={onClearDepthMap}>
                Clear
              </button>
            )}
            <input
              ref={depthInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="visually-hidden"
              onChange={handleDepthChange}
            />
          </div>
        )}

        {settings.depthMode === "ai" && (
          <div className="ai-note">
            <span>
              Downloads {LOCAL_AI_ESTIMATED_MB} locally; relative depth only.
            </span>
            <button
              type="button"
              className="btn"
              onClick={onRunLocalAiDepth}
              disabled={sourceMode !== "image" || depthModelStatus === "loading"}
            >
              {depthModelStatus === "loading"
                ? "Running AI…"
                : depthModelStatus === "ready"
                  ? "Re-run Local AI Depth"
                  : "Download & Estimate Depth"}
            </button>
            {depthModelMessage && <span className="ai-msg">{depthModelMessage}</span>}
          </div>
        )}

        {settings.depthMode !== "off" && (
          <>
            <div className="control">
              <div className="control-header">
                <label htmlFor="depthStrengthSlider">Depth Parallax</label>
                <output htmlFor="depthStrengthSlider">
                  {Math.round(settings.depthStrength * 100)}%
                </output>
              </div>
              <input
                id="depthStrengthSlider"
                type="range"
                min={SETTINGS_LIMITS.depthStrength.min}
                max={SETTINGS_LIMITS.depthStrength.max}
                step={SETTINGS_LIMITS.depthStrength.step}
                value={settings.depthStrength}
                onChange={(e) => onUpdate({ depthStrength: Number(e.target.value) })}
              />
            </div>

            <div className="checkbox-row">
              <label>
                <input
                  type="checkbox"
                  checked={settings.depthInvert}
                  onChange={(e) => onUpdate({ depthInvert: e.target.checked })}
                />
                Invert depth
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={settings.depthPreview}
                  onChange={(e) => onUpdate({ depthPreview: e.target.checked })}
                />
                Preview bands
              </label>
            </div>
          </>
        )}

        <div className="btn-row">
          <button
            type="button"
            className="btn"
            onClick={() => audioInputRef.current?.click()}
            disabled={!hasSource || reducedMotion}
          >
            {audioSession?.kind === "file" ? "♪ Audio" : "Add Audio"}
          </button>
          <button
            type="button"
            className={`btn ${audioSession?.kind === "microphone" ? "primary" : ""}`}
            onClick={audioSession?.kind === "microphone" ? onStopAudio : onStartMicAudio}
            disabled={!hasSource || reducedMotion}
          >
            {audioSession?.kind === "microphone" ? "Stop Mic" : "Live Mic"}
          </button>
        </div>

        {audioSession && (
          <div className="btn-row">
            {audioSession.kind === "file" && (
              <button type="button" className="mini-link" onClick={onToggleAudioPlay}>
                {audioPlaying ? "Pause audio" : "Play audio"}
              </button>
            )}
            <button type="button" className="mini-link" onClick={onStopAudio}>
              Stop audio
            </button>
          </div>
        )}

        <input
          ref={audioInputRef}
          type="file"
          accept="audio/*"
          className="visually-hidden"
          onChange={handleAudioChange}
        />
      </div>

      {/* Export & Playback Actions */}
      <div className="drawer-section">
        <div className="btn-row">
          <select
            aria-label="Export PNG scale"
            className="scale-inline"
            value={settings.exportScale}
            onChange={(e) => onUpdate({ exportScale: Number(e.target.value) as ExportScale })}
          >
            <option value={1}>1×</option>
            <option value={2}>2×</option>
            <option value={3}>3×</option>
          </select>
          <button
            type="button"
            className="btn primary"
            onClick={onExportPng}
            disabled={sourceMode !== "image" || exporting}
          >
            {exporting ? "Exporting…" : "Export PNG"}
          </button>
          <button
            type="button"
            className="btn"
            onClick={onRecordWebm}
            disabled={!hasSource || recording}
          >
            {recording ? "Rec…" : "WebM"}
          </button>
        </div>

        <div className="btn-row">
          <button type="button" className="btn" onClick={onReplayIntro} disabled={!hasSource}>
            Replay Intro
          </button>
          <button type="button" className="btn" onClick={onToggleHideUi}>
            Hide UI (H)
          </button>
        </div>
      </div>

      <div className="hints">
        <b>Click / Drag</b> ripples &bull; <b>&larr;/&rarr;</b> switch photos &bull; <b>I</b> add
        image &bull; Local browser processing only
      </div>
    </aside>
  );
}
