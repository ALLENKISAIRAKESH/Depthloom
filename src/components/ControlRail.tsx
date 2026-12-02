import { useRef, type ChangeEvent } from "react";
import type { AudioReactiveSession } from "../features/audio/audioReactive";
import type { CameraParallaxSession } from "../features/camera/cameraParallax";
import { LOCAL_AI_ESTIMATED_MB, type DepthModelStatus } from "../features/depth/depthProvider";
import { CURATED_PRESETS } from "../features/presets/presets";
import { GLYPH_SET_LABELS } from "../features/renderer/glyphRamp";
import { SETTINGS_LIMITS } from "../features/renderer/settings";
import type {
  BackgroundMode,
  DecodedImage,
  DepthMode,
  FitMode,
  GlyphSetId,
  PaletteId,
  RendererSettings,
} from "../features/renderer/types";

interface ControlRailProps {
  settings: RendererSettings;
  activePresetId: string | null;
  reducedMotion: boolean;
  hasImage: boolean;
  depthImage: DecodedImage | null;
  depthModelStatus: DepthModelStatus;
  depthModelMessage: string;
  audioSession: AudioReactiveSession | null;
  audioPlaying: boolean;
  cameraSession: CameraParallaxSession | null;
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
  onToggleCamera: () => void;
}

const PALETTES: { id: PaletteId; label: string }[] = [
  { id: "original", label: "Original" },
  { id: "mint", label: "Mint" },
  { id: "amber", label: "Amber" },
  { id: "ice", label: "Ice" },
  { id: "mono", label: "Mono" },
];

export function ControlRail({
  settings,
  activePresetId,
  reducedMotion,
  hasImage,
  depthImage,
  depthModelStatus,
  depthModelMessage,
  audioSession,
  audioPlaying,
  cameraSession,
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
  onToggleCamera,
}: ControlRailProps) {
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const depthInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);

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
    <aside className="controls" aria-label="Studio controls">
      <div className="controls-heading">
        <div>
          <span className="eyebrow">TUNE THE OUTPUT</span>
          <h2>Studio controls</h2>
        </div>
        <button type="button" className="reset-button" onClick={onReset}>
          Reset
        </button>
      </div>

      {/* Presets */}
      <section className="control-group" aria-labelledby="group-presets">
        <div className="control-title">
          <span id="group-presets" className="group-label">
            Presets
          </span>
          <div className="inline-actions">
            <button type="button" className="mini-link" onClick={onSaveJson}>
              Save JSON
            </button>
            <button
              type="button"
              className="mini-link"
              onClick={() => jsonInputRef.current?.click()}
            >
              Load
            </button>
          </div>
        </div>
        <div className="preset-grid">
          {CURATED_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`preset-pill ${activePresetId === preset.id ? "selected" : ""}`}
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
          aria-label="Load preset JSON file"
          onChange={handleJsonChange}
        />
      </section>

      {/* Structure */}
      <section className="control-group" aria-label="Structure">
        <div className="control-title">
          <label htmlFor="density">Glyph density</label>
          <output htmlFor="density">{settings.columns} COL</output>
        </div>
        <input
          id="density"
          type="range"
          min={SETTINGS_LIMITS.columns.min}
          max={SETTINGS_LIMITS.columns.max}
          step={SETTINGS_LIMITS.columns.step}
          value={settings.columns}
          onChange={(e) => onUpdate({ columns: Number(e.target.value) })}
        />
        <div className="range-labels">
          <span>LARGER GLYPHS</span>
          <span>FINER DETAIL</span>
        </div>

        <div className="sub-row">
          <label htmlFor="glyph-set" className="sub-label">
            Character language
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
          <div className="sub-row">
            <label htmlFor="custom-ramp" className="sub-label">
              Custom ramp (dark → light)
            </label>
            <input
              id="custom-ramp"
              type="text"
              className="text-input"
              maxLength={96}
              value={settings.customRamp}
              onChange={(e) => onUpdate({ customRamp: e.target.value })}
              placeholder=" .:-=+*#%@"
            />
          </div>
        )}

        <div className="sub-row split-buttons">
          <span className="sub-label">Aspect fit</span>
          <div className="segmented" role="group" aria-label="Image aspect fit">
            {(["contain", "cover"] as FitMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                className={settings.fitMode === mode ? "selected" : ""}
                aria-pressed={settings.fitMode === mode}
                onClick={() => onUpdate({ fitMode: mode })}
              >
                {mode === "contain" ? "Contain" : "Cover"}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Tone & Color */}
      <section className="control-group" aria-label="Tone and color">
        <div className="control-title">
          <label htmlFor="contrast">Contrast</label>
          <output htmlFor="contrast">{settings.contrast.toFixed(1)}×</output>
        </div>
        <input
          id="contrast"
          type="range"
          min={SETTINGS_LIMITS.contrast.min}
          max={SETTINGS_LIMITS.contrast.max}
          step={SETTINGS_LIMITS.contrast.step}
          value={settings.contrast}
          onChange={(e) => onUpdate({ contrast: Number(e.target.value) })}
        />

        <div className="sub-row">
          <div className="control-title compact">
            <label htmlFor="brightness">Brightness</label>
            <output htmlFor="brightness">
              {settings.brightness >= 0 ? "+" : ""}
              {Math.round(settings.brightness * 100)}%
            </output>
          </div>
          <input
            id="brightness"
            type="range"
            min={SETTINGS_LIMITS.brightness.min}
            max={SETTINGS_LIMITS.brightness.max}
            step={SETTINGS_LIMITS.brightness.step}
            value={settings.brightness}
            onChange={(e) => onUpdate({ brightness: Number(e.target.value) })}
          />
        </div>

        <div className="sub-row">
          <span className="sub-label">Color treatment</span>
          <div className="palette-options">
            {PALETTES.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`palette-option ${settings.palette === item.id ? "selected" : ""}`}
                onClick={() => onUpdate({ palette: item.id })}
                aria-pressed={settings.palette === item.id}
              >
                <span className={`swatch swatch-${item.id}`} aria-hidden="true" />
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="sub-row split-buttons">
          <label htmlFor="bg-mode" className="sub-label">
            Canvas background
          </label>
          <select
            id="bg-mode"
            value={settings.background}
            onChange={(e) => onUpdate({ background: e.target.value as BackgroundMode })}
          >
            <option value="darkroom">Darkroom (#070A0D)</option>
            <option value="charcoal">Charcoal (#111619)</option>
            <option value="transparent">Transparent (PNG)</option>
          </select>
        </div>

        <div className="interaction-row compact-toggle">
          <div>
            <strong>Invert tone</strong>
            <span>Swap dense and sparse glyphs</span>
          </div>
          <button
            type="button"
            className={`toggle ${settings.invert ? "on" : ""}`}
            onClick={() => onUpdate({ invert: !settings.invert })}
            role="switch"
            aria-checked={settings.invert}
            aria-label="Invert glyph tone"
          >
            <span />
          </button>
        </div>
      </section>

      {/* Depth & Motion */}
      <section className="control-group" aria-label="Depth and motion">
        <div className="sub-row">
          <label htmlFor="depth-mode" className="sub-label">
            Depth layer source
          </label>
          <select
            id="depth-mode"
            value={settings.depthMode}
            onChange={(e) => onUpdate({ depthMode: e.target.value as DepthMode })}
          >
            <option value="off">Off — flat 2D grid</option>
            <option value="simulated">Simulated — tone & salience field</option>
            <option value="custom">Custom — upload grayscale depth map</option>
            <option value="ai">Local AI — browser ONNX estimation</option>
          </select>
        </div>

        {settings.depthMode === "custom" && (
          <div className="depth-upload-box">
            <button
              type="button"
              className="mini-button"
              onClick={() => depthInputRef.current?.click()}
            >
              {depthImage ? `Map: ${depthImage.name}` : "Upload depth map PNG/JPG"}
            </button>
            {depthImage && (
              <button type="button" className="mini-link" onClick={onClearDepthMap}>
                Remove
              </button>
            )}
            <input
              ref={depthInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="visually-hidden"
              aria-label="Upload custom grayscale depth map"
              onChange={handleDepthChange}
            />
          </div>
        )}

        {settings.depthMode === "ai" && (
          <div className="ai-depth-box">
            <p className="ai-disclosure">
              Downloads {LOCAL_AI_ESTIMATED_MB} ONNX weights once into browser cache. Estimation is
              relative, not true 3D geometry.
            </p>
            <button
              type="button"
              className="mini-button"
              onClick={onRunLocalAiDepth}
              disabled={!hasImage || depthModelStatus === "loading"}
            >
              {depthModelStatus === "loading"
                ? "Running local model…"
                : depthModelStatus === "ready"
                  ? "Re-estimate depth locally"
                  : "Download & Estimate Depth"}
            </button>
            {depthModelMessage && <p className="ai-status">{depthModelMessage}</p>}
          </div>
        )}

        {settings.depthMode !== "off" && (
          <>
            <div className="sub-row">
              <div className="control-title compact">
                <label htmlFor="depth-strength">Depth parallax</label>
                <output htmlFor="depth-strength">{Math.round(settings.depthStrength * 100)}%</output>
              </div>
              <input
                id="depth-strength"
                type="range"
                min={SETTINGS_LIMITS.depthStrength.min}
                max={SETTINGS_LIMITS.depthStrength.max}
                step={SETTINGS_LIMITS.depthStrength.step}
                value={settings.depthStrength}
                onChange={(e) => onUpdate({ depthStrength: Number(e.target.value) })}
              />
            </div>

            <div className="sub-row split-buttons">
              <span className="sub-label">Depth bands</span>
              <div className="segmented" role="group" aria-label="Depth band count">
                {[3, 4, 5].map((count) => (
                  <button
                    key={count}
                    type="button"
                    className={settings.depthBands === count ? "selected" : ""}
                    aria-pressed={settings.depthBands === count}
                    onClick={() => onUpdate({ depthBands: count })}
                  >
                    {count}
                  </button>
                ))}
              </div>
            </div>

            <div className="mini-toggles">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={settings.depthInvert}
                  onChange={(e) => onUpdate({ depthInvert: e.target.checked })}
                />
                Invert depth
              </label>
              <label className="checkbox-label">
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

        <div className="interaction-row">
          <div>
            <strong>Pointer field</strong>
            <span>
              {reducedMotion
                ? "Disabled by OS reduced-motion"
                : "Subtle displacement & parallax"}
            </span>
          </div>
          <button
            type="button"
            className={`toggle ${settings.motionEnabled && !reducedMotion ? "on" : ""}`}
            onClick={() => onUpdate({ motionEnabled: !settings.motionEnabled })}
            disabled={reducedMotion}
            role="switch"
            aria-checked={settings.motionEnabled && !reducedMotion}
            aria-label="Toggle pointer field"
          >
            <span />
          </button>
        </div>

        {settings.motionEnabled && !reducedMotion && (
          <div className="sub-row">
            <div className="control-title compact">
              <label htmlFor="motion-strength">Motion strength</label>
              <output htmlFor="motion-strength">{settings.motionStrength.toFixed(2)}×</output>
            </div>
            <input
              id="motion-strength"
              type="range"
              min={SETTINGS_LIMITS.motionStrength.min}
              max={SETTINGS_LIMITS.motionStrength.max}
              step={SETTINGS_LIMITS.motionStrength.step}
              value={settings.motionStrength}
              onChange={(e) => onUpdate({ motionStrength: Number(e.target.value) })}
            />
            <div className="control-title compact" style={{ marginTop: 10 }}>
              <label htmlFor="motion-radius">Field radius</label>
              <output htmlFor="motion-radius">{settings.motionRadius}px</output>
            </div>
            <input
              id="motion-radius"
              type="range"
              min={SETTINGS_LIMITS.motionRadius.min}
              max={SETTINGS_LIMITS.motionRadius.max}
              step={SETTINGS_LIMITS.motionRadius.step}
              value={settings.motionRadius}
              onChange={(e) => onUpdate({ motionRadius: Number(e.target.value) })}
            />
          </div>
        )}
      </section>

      {/* Experimental Sensors & Audio (Opt-in) */}
      <section className="control-group" aria-label="Audio and camera reactivity">
        <div className="control-title">
          <span className="group-label">Live modulation</span>
          <span className="experimental-tag">OPT-IN</span>
        </div>

        <div className="sensor-actions">
          <button
            type="button"
            className="mini-button"
            onClick={() => audioInputRef.current?.click()}
            disabled={!hasImage || reducedMotion}
          >
            {audioSession?.kind === "file" ? `♪ ${audioSession.sourceLabel}` : "Load audio file"}
          </button>
          <button
            type="button"
            className={`preset-pill ${audioSession?.kind === "microphone" ? "selected" : ""}`}
            onClick={audioSession?.kind === "microphone" ? onStopAudio : onStartMicAudio}
            disabled={!hasImage || reducedMotion}
          >
            {audioSession?.kind === "microphone" ? "Stop Mic" : "Mic"}
          </button>
        </div>

        {audioSession && (
          <div className="inline-actions" style={{ marginTop: 8 }}>
            {audioSession.kind === "file" && (
              <button type="button" className="mini-link" onClick={onToggleAudioPlay}>
                {audioPlaying ? "Pause audio" : "Play audio"}
              </button>
            )}
            <button type="button" className="mini-link" onClick={onStopAudio}>
              Disable audio
            </button>
          </div>
        )}

        <div className="sensor-actions" style={{ marginTop: 8 }}>
          <button
            type="button"
            className={`mini-button ${cameraSession ? "is-active-sensor" : ""}`}
            onClick={onToggleCamera}
            disabled={!hasImage || reducedMotion}
          >
            {cameraSession ? "Stop Camera Tilt (Active)" : "Enable Camera Tilt"}
          </button>
        </div>

        <input
          ref={audioInputRef}
          type="file"
          accept="audio/*"
          className="visually-hidden"
          aria-label="Load local audio file for reactive glyphs"
          onChange={handleAudioChange}
        />
      </section>

      <div className="privacy-note">
        <span aria-hidden="true">◈</span>
        <p>
          <strong>Private by design.</strong> Images, audio, camera frames, and depth maps stay in
          browser memory. Nothing is uploaded or persisted.
        </p>
      </div>
      <div className="controls-bottom">
        <span>DEPTHLOOM</span>
        <span>LOCAL CANVAS 2D</span>
      </div>
    </aside>
  );
}
