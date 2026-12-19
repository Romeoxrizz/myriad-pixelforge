import { useEffect, useMemo, useRef, useState } from 'react';
import JsBarcode from 'jsbarcode';
import { Barcode, Blend, Copy, Download, Grid3x3, Paintbrush, Plus, QrCode, Shuffle, X } from 'lucide-react';
import {
  ASSET_PATTERNS,
  BARCODE_FORMATS,
  QR_ERROR_LEVELS,
  barcodeSettings,
  gradientCss,
  gradientSvg,
  patternSvg,
  qrSvg,
  svgDataUrl,
  type GradientKind,
  type GradientSpec,
  type GradientStop,
  type QrErrorLevel,
} from '../lib/asset-generators';
import {
  HARMONY_SCHEMES,
  contrastRatio,
  generatePalette,
  harmonyColors,
  normalizeHex,
  randomSeed,
  wcagLevel,
  type HarmonyScheme,
} from '../lib/color-tools';
import { downloadDataUrl, downloadText, formatBytes } from '../lib/project';
import type { EditorEngine } from './engine';
import type { EditorSnapshot } from './types';

type AssetSection = 'qr' | 'barcode' | 'palette' | 'gradient' | 'pattern';
type Toast = (message: string, tone?: 'info' | 'error') => void;

const SECTIONS: { id: AssetSection; label: string; icon: typeof QrCode }[] = [
  { id: 'qr', label: 'QR', icon: QrCode },
  { id: 'barcode', label: 'Bars', icon: Barcode },
  { id: 'palette', label: 'Colour', icon: Blend },
  { id: 'gradient', label: 'Fade', icon: Paintbrush },
  { id: 'pattern', label: 'Pattern', icon: Grid3x3 },
];

const errorText = (error: unknown, fallback: string): string => (error instanceof Error && error.message ? error.message : fallback);

/** Shared "run an action, then toast success or the plain-language error" helper. */
function useAction(onToast: Toast) {
  return async (action: () => Promise<void> | void, success: string) => {
    try {
      await action();
      onToast(success);
    } catch (error) {
      onToast(errorText(error, 'That did not work. Please try again.'), 'error');
    }
  };
}

/* ------------------------------------------------------------------ QR codes */

function QrTool({ engine, onToast }: { engine: EditorEngine; onToast: Toast }) {
  const run = useAction(onToast);
  const [text, setText] = useState('https://example.com');
  const [level, setLevel] = useState<QrErrorLevel>('M');
  const [cellSize, setCellSize] = useState(8);
  const [margin, setMargin] = useState(4);
  const [dark, setDark] = useState('#0b0b0e');
  const [light, setLight] = useState('#ffffff');

  const result = useMemo(() => {
    try {
      const svg = qrSvg(text, { level, cellSize, margin, dark, light });
      return { svg, url: svgDataUrl(svg), error: '' };
    } catch (error) {
      return { svg: '', url: '', error: errorText(error, 'That text could not be turned into a QR code.') };
    }
  }, [text, level, cellSize, margin, dark, light]);

  return (
    <div className="asset-tool">
      <label className="field-label" htmlFor="qr-text">Text, link or Wi-Fi details</label>
      <textarea
        id="qr-text"
        className="textarea-input"
        rows={3}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="https://your-link.com"
        spellCheck={false}
      />
      <div className="asset-grid-2">
        <label className="asset-field">
          <span className="field-label">Error recovery</span>
          <select className="select-input full" value={level} onChange={(event) => setLevel(event.target.value as QrErrorLevel)} aria-label="QR error correction level">
            {QR_ERROR_LEVELS.map((item) => (
              <option key={item.id} value={item.id} title={item.hint}>
                {item.label} — {item.hint.split('·')[0].trim()}
              </option>
            ))}
          </select>
        </label>
        <label className="asset-field">
          <span className="field-label">Quiet zone</span>
          <select className="select-input full" value={margin} onChange={(event) => setMargin(Number(event.target.value))} aria-label="QR quiet zone in modules">
            {[0, 1, 2, 4, 6, 8].map((value) => (
              <option key={value} value={value}>
                {value} module{value === 1 ? '' : 's'}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="range-field">
        <span className="range-head">
          <span>Sharpness (pixels per module)</span>
          <output>{cellSize}</output>
        </span>
        <input type="range" min={2} max={24} step={1} value={cellSize} onChange={(event) => setCellSize(Number(event.target.value))} />
      </label>
      <div className="asset-grid-2">
        <div className="color-field">
          <span className="field-label">Pattern colour</span>
          <div className="color-input-row">
            <input type="color" value={normalizeHex(dark) ?? '#0b0b0e'} onChange={(event) => setDark(event.target.value)} aria-label="QR pattern colour" />
            <input className="text-input mono" value={dark} maxLength={7} onChange={(event) => setDark(event.target.value)} aria-label="QR pattern hex" />
          </div>
        </div>
        <div className="color-field">
          <span className="field-label">Background</span>
          <div className="color-input-row">
            <input type="color" value={normalizeHex(light) ?? '#ffffff'} onChange={(event) => setLight(event.target.value)} aria-label="QR background colour" />
            <input className="text-input mono" value={light} maxLength={7} onChange={(event) => setLight(event.target.value)} aria-label="QR background hex" />
          </div>
        </div>
      </div>
      {result.error ? (
        <p className="asset-error" role="alert">{result.error}</p>
      ) : (
        <>
          <div className="asset-preview asset-preview-qr">
            <img src={result.url} alt={`QR code for ${text.slice(0, 60)}`} />
          </div>
          <p className="micro-note">Keep dark and light colours far apart in brightness so phones can read it. Generated offline — nothing is sent anywhere.</p>
          <div className="btn-row">
            <button type="button" className="btn btn-primary grow" onClick={() => void run(() => engine.addImageFromDataUrl(result.url, 'QR code'), 'QR code added to the canvas.')}>
              <Plus size={15} /> Add to design
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => downloadText(result.svg, 'qr-code.svg', 'image/svg+xml')} title="Download a crisp SVG">
              <Download size={15} /> SVG
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Barcodes */

function BarcodeTool({ engine, onToast }: { engine: EditorEngine; onToast: Toast }) {
  const run = useAction(onToast);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [format, setFormat] = useState('CODE128');
  const [value, setValue] = useState('PIXELFORGE-001');
  const [height, setHeight] = useState(96);
  const [displayValue, setDisplayValue] = useState(true);
  const [dark, setDark] = useState('#0b0b0e');
  const [light, setLight] = useState('#ffffff');
  const [renderError, setRenderError] = useState('');

  const settings = useMemo(() => {
    try {
      return { data: barcodeSettings(value, { format, height, dark, light, displayValue }), error: '' };
    } catch (error) {
      return { data: null, error: errorText(error, 'That value cannot be turned into a barcode.') };
    }
  }, [value, format, height, dark, light, displayValue]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    if (!settings.data) {
      setRenderError('');
      return;
    }
    try {
      JsBarcode(canvas, value.trim(), {
        ...settings.data,
        valid: (ok: boolean) => setRenderError(ok ? '' : 'That value cannot be drawn in this barcode format.'),
      });
    } catch (error) {
      setRenderError(errorText(error, 'That value cannot be drawn in this barcode format.'));
    }
  }, [settings, value]);

  const problem = settings.error || renderError;
  const barcodeName = BARCODE_FORMATS.find((item) => item.id === format)?.label ?? format;
  const addToDesign = async () => {
    const canvas = canvasRef.current;
    if (!canvas || problem) throw new Error(problem || 'Nothing to add yet.');
    await engine.addImageFromDataUrl(canvas.toDataURL('image/png'), `${barcodeName} barcode`);
  };
  const download = () => {
    const canvas = canvasRef.current;
    if (!canvas || problem) return;
    downloadDataUrl(canvas.toDataURL('image/png'), `barcode-${format.toLowerCase()}.png`);
  };

  return (
    <div className="asset-tool">
      <label className="asset-field">
        <span className="field-label">Format</span>
        <select className="select-input full" value={format} onChange={(event) => setFormat(event.target.value)} aria-label="Barcode format">
          {BARCODE_FORMATS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
      </label>
      <p className="micro-note">{BARCODE_FORMATS.find((item) => item.id === format)?.hint}</p>
      <label className="field-label" htmlFor="barcode-value">Value</label>
      <input
        id="barcode-value"
        className="text-input mono"
        value={value}
        maxLength={80}
        onChange={(event) => setValue(event.target.value)}
        placeholder="PIXELFORGE-001"
        spellCheck={false}
      />
      <label className="range-field">
        <span className="range-head">
          <span>Bar height</span>
          <output>{height} px</output>
        </span>
        <input type="range" min={40} max={200} step={4} value={height} onChange={(event) => setHeight(Number(event.target.value))} />
      </label>
      <label className="check-row">
        <input type="checkbox" checked={displayValue} onChange={(event) => setDisplayValue(event.target.checked)} />
        Show the value under the bars
      </label>
      <div className="asset-grid-2">
        <div className="color-field">
          <span className="field-label">Bars</span>
          <div className="color-input-row">
            <input type="color" value={normalizeHex(dark) ?? '#0b0b0e'} onChange={(event) => setDark(event.target.value)} aria-label="Barcode bar colour" />
            <input className="text-input mono" value={dark} maxLength={7} onChange={(event) => setDark(event.target.value)} aria-label="Barcode bar hex" />
          </div>
        </div>
        <div className="color-field">
          <span className="field-label">Background</span>
          <div className="color-input-row">
            <input type="color" value={normalizeHex(light) ?? '#ffffff'} onChange={(event) => setLight(event.target.value)} aria-label="Barcode background colour" />
            <input className="text-input mono" value={light} maxLength={7} onChange={(event) => setLight(event.target.value)} aria-label="Barcode background hex" />
          </div>
        </div>
      </div>
      <div className="asset-preview asset-preview-barcode" aria-live="polite">
        <canvas ref={canvasRef} style={{ display: problem ? 'none' : 'block' }} />
        {problem && <p className="asset-error" role="alert">{problem}</p>}
      </div>
      {!problem && (
        <p className="micro-note">Drawn in your browser with JsBarcode. Scan-test retail codes before printing at scale.</p>
      )}
      <div className="btn-row">
        <button type="button" className="btn btn-primary grow" disabled={Boolean(problem)} onClick={() => void run(addToDesign, `${barcodeName} barcode added to the canvas.`)}>
          <Plus size={15} /> Add to design
        </button>
        <button type="button" className="btn btn-secondary" disabled={Boolean(problem)} onClick={download} title="Download a PNG">
          <Download size={15} /> PNG
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Palettes */

function PaletteTool({ engine, snapshot, onToast }: { engine: EditorEngine; snapshot: EditorSnapshot; onToast: Toast }) {
  const [mode, setMode] = useState<'harmony' | 'seeded'>('harmony');
  const [base, setBase] = useState('#ff6a3d');
  const [scheme, setScheme] = useState<HarmonyScheme>('analogous');
  const [seed, setSeed] = useState(20261219);

  const colors = useMemo(() => {
    if (mode === 'seeded') return generatePalette(seed);
    const safeBase = normalizeHex(base) ?? '#ff6a3d';
    try {
      return harmonyColors(safeBase, scheme);
    } catch {
      return generatePalette(seed);
    }
  }, [mode, base, scheme, seed]);

  const copy = (color: string) => {
    navigator.clipboard
      ?.writeText(color)
      .then(() => onToast(`${color} copied to the clipboard.`))
      .catch(() => onToast(`${color} — copy it from the swatch label.`));
  };

  const saveToBrand = () => {
    const current = snapshot.brand.colors;
    const merged = [...current];
    for (const color of colors) if (!merged.includes(color) && merged.length < 12) merged.push(color);
    if (merged.length === current.length) {
      onToast('Those colours are already in your brand kit.');
      return;
    }
    engine.setBrand({ ...snapshot.brand, colors: merged });
    onToast(`Saved ${merged.length - current.length} colour${merged.length - current.length === 1 ? '' : 's'} to the brand kit.`);
  };

  const setGradientBackground = () => {
    const stops = colors.map((color, index) => ({ color, position: Math.round((index / Math.max(1, colors.length - 1)) * 100) }));
    engine.setBackgroundFill(gradientCss({ kind: 'linear', angle: 135, stops }));
    onToast('Palette set as a gradient background.');
  };

  const firstContrast = contrastRatio(colors[0], '#0b0b0e');
  const level = wcagLevel(firstContrast);

  return (
    <div className="asset-tool">
      <div className="seg-row" role="group" aria-label="Palette source">
        <button type="button" className={`mini-btn${mode === 'harmony' ? ' active' : ''}`} aria-pressed={mode === 'harmony'} onClick={() => setMode('harmony')}>
          From a colour
        </button>
        <button type="button" className={`mini-btn${mode === 'seeded' ? ' active' : ''}`} aria-pressed={mode === 'seeded'} onClick={() => setMode('seeded')}>
          Surprise me
        </button>
      </div>
      {mode === 'harmony' ? (
        <>
          <div className="color-field">
            <span className="field-label">Base colour</span>
            <div className="color-input-row">
              <input type="color" value={normalizeHex(base) ?? '#ff6a3d'} onChange={(event) => setBase(event.target.value)} aria-label="Base colour" />
              <input className="text-input mono" value={base} maxLength={7} onChange={(event) => setBase(event.target.value)} aria-label="Base colour hex" />
            </div>
          </div>
          <label className="asset-field">
            <span className="field-label">Harmony rule</span>
            <select className="select-input full" value={scheme} onChange={(event) => setScheme(event.target.value as HarmonyScheme)} aria-label="Colour harmony rule">
              {HARMONY_SCHEMES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <p className="micro-note">{HARMONY_SCHEMES.find((item) => item.id === scheme)?.hint}</p>
        </>
      ) : (
        <div className="asset-seed-row">
          <label className="asset-field grow">
            <span className="field-label">Seed</span>
            <input
              className="text-input mono"
              type="number"
              min={1}
              value={seed}
              onChange={(event) => setSeed(Math.max(1, Math.floor(Number(event.target.value) || 1)) >>> 0)}
              aria-label="Palette seed"
            />
          </label>
          <button type="button" className="btn btn-secondary" onClick={() => setSeed(randomSeed())} title="Try another seed">
            <Shuffle size={15} /> Shuffle
          </button>
        </div>
      )}
      <div className="asset-palette" aria-label="Palette colours">
        {colors.map((color, index) => (
          <button key={`${color}-${index}`} type="button" className="asset-swatch" onClick={() => copy(color)} title={`Copy ${color}`} style={{ background: color }}>
            <span className="asset-swatch-copy">
              <Copy size={13} />
            </span>
            <span className="asset-swatch-hex">{color}</span>
          </button>
        ))}
      </div>
      <p className="micro-note">
        Click a swatch to copy its hex. First colour on dark ink: <strong>{firstContrast.toFixed(1)}:1</strong> — {level}.
      </p>
      <div className="btn-row wrap">
        <button type="button" className="btn btn-primary grow" onClick={saveToBrand}>
          <Plus size={15} /> Save to brand kit
        </button>
        <button type="button" className="btn btn-secondary grow" onClick={setGradientBackground}>
          <Paintbrush size={15} /> Gradient background
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Gradients */

const DEFAULT_STOPS: GradientStop[] = [
  { color: '#ff6a3d', position: 0 },
  { color: '#0b0b0e', position: 100 },
];

function GradientTool({ engine, onToast }: { engine: EditorEngine; onToast: Toast }) {
  const run = useAction(onToast);
  const [kind, setKind] = useState<GradientKind>('linear');
  const [angle, setAngle] = useState(135);
  const [stops, setStops] = useState<GradientStop[]>(DEFAULT_STOPS);

  const spec: GradientSpec = { kind, angle, stops };
  const together = useMemo(() => {
    try {
      const css = gradientCss(spec);
      const svg = gradientSvg(spec, 1200, 800);
      return { css, svg, error: '' };
    } catch (error) {
      return { css: '', svg: '', error: errorText(error, 'That gradient is not valid.') };
    }
  }, [kind, angle, stops]);

  const updateStop = (index: number, patch: Partial<GradientStop>) => {
    setStops((current) => current.map((stop, i) => (i === index ? { ...stop, ...patch } : stop)));
  };
  const addStop = () => {
    if (stops.length >= 6) return;
    const sorted = [...stops].sort((a, b) => a.position - b.position);
    let gapIndex = 0;
    let widest = -1;
    for (let i = 0; i < sorted.length - 1; i += 1) {
      const gap = sorted[i + 1].position - sorted[i].position;
      if (gap > widest) {
        widest = gap;
        gapIndex = i;
      }
    }
    const mid = Math.round((sorted[gapIndex].position + sorted[gapIndex + 1].position) / 2);
    setStops([...sorted, { color: '#f4efe5', position: mid }]);
  };
  const removeStop = (index: number) => {
    if (stops.length <= 2) return;
    setStops(stops.filter((_, i) => i !== index));
  };

  const addToDesign = () => engine.addImageFromDataUrl(svgDataUrl(together.svg), 'Gradient');
  const downloadSvg = () => downloadText(together.svg, `gradient-${kind}.svg`, 'image/svg+xml');

  return (
    <div className="asset-tool">
      <div className="seg-row" role="group" aria-label="Gradient kind">
        <button type="button" className={`mini-btn${kind === 'linear' ? ' active' : ''}`} aria-pressed={kind === 'linear'} onClick={() => setKind('linear')}>
          Linear
        </button>
        <button type="button" className={`mini-btn${kind === 'radial' ? ' active' : ''}`} aria-pressed={kind === 'radial'} onClick={() => setKind('radial')}>
          Radial
        </button>
      </div>
      {kind === 'linear' && (
        <label className="range-field">
          <span className="range-head">
            <span>Angle</span>
            <output>{angle}°</output>
          </span>
          <input type="range" min={0} max={360} step={5} value={angle} onChange={(event) => setAngle(Number(event.target.value))} />
        </label>
      )}
      <div className="asset-stops">
        {stops.map((stop, index) => (
          <div className="asset-stop" key={index}>
            <input
              type="color"
              value={normalizeHex(stop.color) ?? '#000000'}
              onChange={(event) => updateStop(index, { color: event.target.value })}
              aria-label={`Stop ${index + 1} colour`}
            />
            <input
              className="text-input mono"
              value={stop.color}
              maxLength={7}
              onChange={(event) => updateStop(index, { color: event.target.value })}
              aria-label={`Stop ${index + 1} hex`}
            />
            <input
              className="text-input mono asset-stop-pos"
              type="number"
              min={0}
              max={100}
              value={stop.position}
              onChange={(event) => updateStop(index, { position: Math.min(100, Math.max(0, Math.round(Number(event.target.value) || 0))) })}
              aria-label={`Stop ${index + 1} position percent`}
            />
            <span className="asset-stop-unit">%</span>
            <button type="button" className="icon-btn asset-stop-remove" onClick={() => removeStop(index)} disabled={stops.length <= 2} aria-label={`Remove stop ${index + 1}`} title={stops.length <= 2 ? 'A gradient needs at least two stops' : 'Remove stop'}>
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
      <div className="btn-row">
        <button type="button" className="btn btn-secondary btn-sm grow" onClick={addStop} disabled={stops.length >= 6}>
          <Plus size={14} /> Add stop
        </button>
      </div>
      {together.error ? (
        <p className="asset-error" role="alert">{together.error}</p>
      ) : (
        <>
          <div className="asset-preview asset-preview-gradient" style={{ background: together.css }} />
          <p className="micro-note">
            {kind === 'linear'
              ? 'Set it straight onto the artboard as the background, or place it as a picture.'
              : 'Radial gradients can be placed on the canvas or downloaded; artboard backgrounds use linear gradients.'}
          </p>
          <div className="btn-row wrap">
            {kind === 'linear' && (
              <button type="button" className="btn btn-primary grow" onClick={() => void run(() => engine.setBackgroundFill(together.css), 'Gradient set as the background.')}>
                <Paintbrush size={15} /> Set as background
              </button>
            )}
            <button type="button" className={`btn ${kind === 'linear' ? 'btn-secondary' : 'btn-primary'} grow`} onClick={() => void run(addToDesign, 'Gradient added to the canvas.')}>
              <Plus size={15} /> Add to design
            </button>
          </div>
          <button type="button" className="btn btn-secondary btn-sm full" onClick={() => run(downloadSvg, 'Gradient downloaded as SVG.')}>
            <Download size={14} /> Download SVG (1200 × 800)
          </button>
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ Patterns */

function PatternTool({ engine, onToast }: { engine: EditorEngine; onToast: Toast }) {
  const run = useAction(onToast);
  const [kind, setKind] = useState('dots');
  const [fg, setFg] = useState('#ff6a3d');
  const [bg, setBg] = useState('#0b0b0e');
  const [scale, setScale] = useState(1);

  const preview = useMemo(() => {
    const safeFg = normalizeHex(fg) ?? '#ff6a3d';
    const safeBg = normalizeHex(bg) ?? '#0b0b0e';
    return {
      url: svgDataUrl(patternSvg(kind, { fg: safeFg, bg: safeBg, scale, size: 480 })),
      tiles: ASSET_PATTERNS.map((item) => ({
        id: item.id,
        url: svgDataUrl(patternSvg(item.id, { fg: safeFg, bg: safeBg, scale: 1, size: 96 })),
      })),
    };
  }, [kind, fg, bg, scale]);

  const placed = () => svgDataUrl(patternSvg(kind, { fg: normalizeHex(fg) ?? '#ff6a3d', bg: normalizeHex(bg) ?? '#0b0b0e', scale, size: 960 }));
  const label = ASSET_PATTERNS.find((item) => item.id === kind)?.label ?? kind;

  return (
    <div className="asset-tool">
      <span className="field-label">Pattern</span>
      <div className="asset-pattern-grid" role="group" aria-label="Pattern style">
        {preview.tiles.map((tile) => (
          <button
            key={tile.id}
            type="button"
            className={`asset-pattern-tile${kind === tile.id ? ' active' : ''}`}
            aria-pressed={kind === tile.id}
            title={ASSET_PATTERNS.find((item) => item.id === tile.id)?.label}
            onClick={() => setKind(tile.id)}
          >
            <img src={tile.url} alt="" />
          </button>
        ))}
      </div>
      <div className="asset-grid-2">
        <div className="color-field">
          <span className="field-label">Pattern colour</span>
          <div className="color-input-row">
            <input type="color" value={normalizeHex(fg) ?? '#ff6a3d'} onChange={(event) => setFg(event.target.value)} aria-label="Pattern colour" />
            <input className="text-input mono" value={fg} maxLength={7} onChange={(event) => setFg(event.target.value)} aria-label="Pattern colour hex" />
          </div>
        </div>
        <div className="color-field">
          <span className="field-label">Background</span>
          <div className="color-input-row">
            <input type="color" value={normalizeHex(bg) ?? '#0b0b0e'} onChange={(event) => setBg(event.target.value)} aria-label="Pattern background colour" />
            <input className="text-input mono" value={bg} maxLength={7} onChange={(event) => setBg(event.target.value)} aria-label="Pattern background hex" />
          </div>
        </div>
      </div>
      <label className="range-field">
        <span className="range-head">
          <span>Tile scale</span>
          <output>{scale.toFixed(1)}×</output>
        </span>
        <input type="range" min={0.5} max={3} step={0.1} value={scale} onChange={(event) => setScale(Number(event.target.value))} />
      </label>
      <div className="asset-preview asset-preview-pattern">
        <img src={preview.url} alt={`${label} pattern preview`} />
      </div>
      <p className="micro-note">Seamless SVG tiles — scale them to any size and they stay razor sharp.</p>
      <div className="btn-row">
        <button type="button" className="btn btn-primary grow" onClick={() => void run(() => engine.addImageFromDataUrl(placed(), `${label} pattern`), `${label} pattern added to the canvas.`)}>
          <Plus size={15} /> Add to design
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          title="Download a 960 px SVG tile sheet"
          onClick={() => {
            const svg = patternSvg(kind, { fg: normalizeHex(fg) ?? '#ff6a3d', bg: normalizeHex(bg) ?? '#0b0b0e', scale, size: 960 });
            onToast(`Downloaded ${label.toLowerCase()} pattern (${formatBytes(svg.length)} SVG).`);
            downloadText(svg, `pattern-${kind}.svg`, 'image/svg+xml');
          }}
        >
          <Download size={15} /> SVG
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ panel */

export function AssetPanel({ engine, snapshot, onToast }: { engine: EditorEngine; snapshot: EditorSnapshot; onToast: Toast }) {
  const [section, setSection] = useState<AssetSection>('qr');
  return (
    <div className="panel-section asset-panel">
      <div className="asset-tabs" role="tablist" aria-label="Asset generators">
        {SECTIONS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={section === item.id}
            className={section === item.id ? 'active' : ''}
            onClick={() => setSection(item.id)}
          >
            <item.icon size={15} strokeWidth={1.9} />
            <span>{item.label}</span>
          </button>
        ))}
      </div>
      {section === 'qr' && <QrTool engine={engine} onToast={onToast} />}
      {section === 'barcode' && <BarcodeTool engine={engine} onToast={onToast} />}
      {section === 'palette' && <PaletteTool engine={engine} snapshot={snapshot} onToast={onToast} />}
      {section === 'gradient' && <GradientTool engine={engine} onToast={onToast} />}
      {section === 'pattern' && <PatternTool engine={engine} onToast={onToast} />}
    </div>
  );
}
