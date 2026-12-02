import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";

type Palette = "original" | "mint" | "amber" | "ice";
type GlyphSet = "standard" | "blocks" | "minimal";

const GLYPHS: Record<GlyphSet, string> = {
  standard: " .'\u0060^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
  blocks: " ░▒▓█",
  minimal: " .:-=+*#%@",
};

const PALETTE: Record<Palette, string> = {
  original: "",
  mint: "#9bf5d0",
  amber: "#ffbd72",
  ice: "#a9d8ff",
};

function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const pointerRef = useRef({ x: -1000, y: -1000, active: false });
  const frameRef = useRef<number | null>(null);
  const [imageName, setImageName] = useState("");
  const [hasImage, setHasImage] = useState(false);
  const [columns, setColumns] = useState(112);
  const [glyphSet, setGlyphSet] = useState<GlyphSet>("standard");
  const [palette, setPalette] = useState<Palette>("original");
  const [intensity, setIntensity] = useState(1);
  const [interactive, setInteractive] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const image = imageRef.current;
    if (!canvas || !image) return;

    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(bounds.width * dpr);
    const height = Math.round(bounds.height * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#070a0d";
    ctx.fillRect(0, 0, width, height);

    const sample = document.createElement("canvas");
    const sampleCtx = sample.getContext("2d", { willReadFrequently: true });
    if (!sampleCtx) return;

    const cellW = width / columns;
    const cellH = cellW / 0.62;
    const rows = Math.max(1, Math.ceil(height / cellH));
    sample.width = columns;
    sample.height = rows;
    const scale = Math.max(sample.width / image.naturalWidth, sample.height / image.naturalHeight);
    const sourceW = sample.width / scale;
    const sourceH = sample.height / scale;
    const sx = (image.naturalWidth - sourceW) / 2;
    const sy = (image.naturalHeight - sourceH) / 2;
    sampleCtx.drawImage(image, sx, sy, sourceW, sourceH, 0, 0, sample.width, sample.height);
    const pixels = sampleCtx.getImageData(0, 0, sample.width, sample.height).data;

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `${Math.ceil(cellH * 0.9)}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
    const glyphs = GLYPHS[glyphSet];
    const pointer = pointerRef.current;
    const time = performance.now() * 0.001;

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < columns; x++) {
        const i = (y * columns + x) * 4;
        const red = pixels[i];
        const green = pixels[i + 1];
        const blue = pixels[i + 2];
        const luminance = (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255;
        const adjusted = Math.max(0, Math.min(1, (luminance - 0.5) * intensity + 0.5));
        const index = Math.min(glyphs.length - 1, Math.floor((1 - adjusted) * (glyphs.length - 1)));
        const glyph = glyphs[index];
        if (glyph === " ") continue;

        const baseX = (x + 0.5) * cellW;
        const baseY = (y + 0.5) * cellH;
        let offsetX = 0;
        let offsetY = 0;
        if (interactive && pointer.active) {
          const dx = baseX - pointer.x * dpr;
          const dy = baseY - pointer.y * dpr;
          const distance = Math.sqrt(dx * dx + dy * dy);
          const radius = 145 * dpr;
          if (distance < radius && distance > 0.1) {
            const falloff = (1 - distance / radius) ** 2;
            const wave = Math.sin(distance * 0.055 - time * 5) * 9 * dpr * falloff;
            offsetX = (dx / distance) * wave;
            offsetY = (dy / distance) * wave;
          }
        }

        if (palette === "original") {
          const boost = 0.55 + adjusted * 0.65;
          ctx.fillStyle = `rgb(${Math.min(255, red * boost)}, ${Math.min(255, green * boost)}, ${Math.min(255, blue * boost)})`;
        } else {
          ctx.fillStyle = PALETTE[palette];
          ctx.globalAlpha = 0.25 + adjusted * 0.75;
        }
        ctx.fillText(glyph, baseX + offsetX, baseY + offsetY);
        ctx.globalAlpha = 1;
      }
    }
  }, [columns, glyphSet, palette, intensity, interactive]);

  useEffect(() => {
    draw();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [draw, hasImage]);

  useEffect(() => {
    if (!interactive || !pointerRef.current.active) return;
    const animate = () => {
      draw();
      frameRef.current = requestAnimationFrame(animate);
    };
    frameRef.current = requestAnimationFrame(animate);
    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    };
  }, [interactive, draw]);

  const loadFile = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Choose an image file (PNG, JPG, WebP, or GIF).");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setError("That image is larger than 20 MB. Choose a smaller file.");
      return;
    }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      if (imageRef.current?.src.startsWith("blob:")) URL.revokeObjectURL(imageRef.current.src);
      imageRef.current = image;
      setImageName(file.name);
      setHasImage(true);
      setError("");
      draw();
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      setError("This image could not be opened. Try another file.");
    };
    image.src = url;
  };

  useEffect(() => () => {
    if (imageRef.current?.src.startsWith("blob:")) URL.revokeObjectURL(imageRef.current.src);
  }, []);

  const exportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasImage) return;
    canvas.toBlob((blob) => {
      if (!blob) {
        setError("Export failed. Please try again.");
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "depthloom-artwork.png";
      link.click();
      URL.revokeObjectURL(url);
    }, "image/png");
  };

  const onPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    pointerRef.current = { x: event.clientX - rect.left, y: event.clientY - rect.top, active: true };
    draw();
    if (frameRef.current === null && interactive) {
      const animate = () => {
        if (!pointerRef.current.active || !interactive) { frameRef.current = null; return; }
        draw();
        frameRef.current = requestAnimationFrame(animate);
      };
      frameRef.current = requestAnimationFrame(animate);
    }
  };

  const resetPointer = () => {
    pointerRef.current.active = false;
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    draw();
  };

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Depthloom home">
          <span className="brand-mark">D</span>
          <span>depthloom<span className="brand-dot">.</span></span>
        </a>
        <div className="topbar-right">
          <span className="local-badge"><span className="status-dot" /> LOCAL PROCESSING</span>
          <a className="github-link" href="https://github.com/ALLENKISAIRAKESH/Depthloom" target="_blank" rel="noreferrer">GitHub ↗</a>
        </div>
      </header>

      <section className="intro">
        <div className="eyebrow">IMAGE PLAYGROUND <span>—</span> 001</div>
        <h1>Weave images into <em>dimensions.</em></h1>
        <p>Turn pixels into living glyphs. Move through the image and watch the texture respond.</p>
      </section>

      <section className="workspace">
        <div className="stage-column">
          <div className="stage-toolbar">
            <div className="stage-label"><span className="live-dot" /> CANVAS <span className="muted">/</span> {hasImage ? imageName : "AWAITING IMAGE"}</div>
            <div className="stage-actions">
              <button className="text-button" onClick={() => fileInputRef.current?.click()}>↥ Replace image</button>
              <button className="export-button" onClick={exportPng} disabled={!hasImage}>Export PNG <span>↗</span></button>
            </div>
          </div>
          <div
            className={`canvas-frame ${dragging ? "is-dragging" : ""} ${!hasImage ? "is-empty" : ""}`}
            onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => { event.preventDefault(); setDragging(false); loadFile(event.dataTransfer.files[0]); }}
          >
            <canvas
              ref={canvasRef}
              onPointerMove={onPointerMove}
              onPointerLeave={resetPointer}
              aria-label="Interactive glyph artwork preview"
            />
            {!hasImage && (
              <div className="empty-state">
                <div className="upload-icon">↥</div>
                <h2>Give your pixels a new dimension.</h2>
                <p>Drop an image here, or choose a file from your device.</p>
                <button className="choose-button" onClick={() => fileInputRef.current?.click()}>Choose an image <span>↗</span></button>
                <span className="file-hint">PNG · JPG · WEBP · GIF &nbsp; / &nbsp; MAX 20 MB</span>
              </div>
            )}
            {dragging && <div className="drop-overlay">DROP TO TRANSFORM</div>}
          </div>
          <div className="stage-footer">
            <span>{hasImage ? "MOVE YOUR CURSOR OVER THE ARTWORK" : "YOUR IMAGE STAYS ON THIS DEVICE"}</span>
            <span>DEPTHLOOM / EXPERIMENT 001</span>
          </div>
          {error && <p className="error-message" role="alert">{error}</p>}
          <input ref={fileInputRef} className="visually-hidden" type="file" accept="image/*" onChange={(event) => loadFile(event.target.files?.[0])} />
        </div>

        <aside className="controls">
          <div className="controls-heading">
            <div><span className="eyebrow">TUNE THE OUTPUT</span><h2>Studio controls</h2></div>
            <span className="control-count">01—04</span>
          </div>

          <div className="control-group">
            <div className="control-title"><label htmlFor="density">Glyph density</label><output>{columns} COL</output></div>
            <input id="density" type="range" min="48" max="180" step="4" value={columns} onChange={(e) => setColumns(Number(e.target.value))} />
            <div className="range-labels"><span>LESS DETAIL</span><span>MORE DETAIL</span></div>
          </div>

          <div className="control-group">
            <div className="control-title"><label htmlFor="glyph-set">Character language</label></div>
            <select id="glyph-set" value={glyphSet} onChange={(e) => setGlyphSet(e.target.value as GlyphSet)}>
              <option value="standard">Standard — full spectrum</option>
              <option value="blocks">Block — solid texture</option>
              <option value="minimal">Minimal — clean shapes</option>
            </select>
          </div>

          <div className="control-group">
            <div className="control-title"><label>Color treatment</label></div>
            <div className="palette-options">
              {(["original", "mint", "amber", "ice"] as Palette[]).map((item) => (
                <button key={item} className={`palette-option ${palette === item ? "selected" : ""}`} onClick={() => setPalette(item)} aria-pressed={palette === item}>
                  <span className={`swatch swatch-${item}`} />{item === "original" ? "Original" : item[0].toUpperCase() + item.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div className="control-group">
            <div className="control-title"><label htmlFor="contrast">Contrast</label><output>{intensity.toFixed(1)}×</output></div>
            <input id="contrast" type="range" min="0.5" max="1.8" step="0.1" value={intensity} onChange={(e) => setIntensity(Number(e.target.value))} />
            <div className="range-labels"><span>SOFTER</span><span>SHARPER</span></div>
          </div>

          <div className="control-divider" />
          <div className="interaction-row">
            <div><strong>Pointer field</strong><span>Subtle glyph displacement</span></div>
            <button className={`toggle ${interactive ? "on" : ""}`} onClick={() => setInteractive(!interactive)} role="switch" aria-checked={interactive} aria-label="Toggle pointer field"><span /></button>
          </div>
          <div className="privacy-note"><span>◈</span><p><strong>Private by design.</strong> Your image is processed locally in this browser. Nothing is uploaded.</p></div>
          <div className="controls-bottom"><span>DEPTHLOOM</span><span>BUILD 0.1.0</span></div>
        </aside>
      </section>

      <footer className="page-footer">
        <span>AN IMAGE IS A WORLD WAITING TO BE REARRANGED.</span>
        <span>MADE FOR EXPERIMENTATION <span className="footer-star">✳</span></span>
      </footer>
    </main>
  );
}

export default App;
