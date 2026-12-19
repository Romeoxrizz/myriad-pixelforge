import qrcode from 'qrcode-generator';
import { createRng, hashSeed, normalizeHex } from './color-tools';

/* ------------------------------------------------------------------ QR codes */

export type QrErrorLevel = 'L' | 'M' | 'Q' | 'H';

export const QR_ERROR_LEVELS: { id: QrErrorLevel; label: string; hint: string }[] = [
  { id: 'L', label: 'L', hint: 'Low · 7% recovery — smallest pattern' },
  { id: 'M', label: 'M', hint: 'Medium · 15% recovery — best all-round choice' },
  { id: 'Q', label: 'Q', hint: 'Quartile · 25% recovery' },
  { id: 'H', label: 'H', hint: 'High · 30% recovery — survives damage, densest pattern' },
];

export interface QrOptions {
  level?: QrErrorLevel;
  /** Pixels per QR module (2–24, default 8). */
  cellSize?: number;
  /** Quiet zone in modules (0–8, default 4). */
  margin?: number;
  dark?: string;
  light?: string;
}

/** Longest text, in UTF-8 bytes, accepted for a QR code. Version 40 at level M holds about 2,300 bytes. */
export const QR_MAX_BYTES = 1500;

const clampNumber = (value: unknown, min: number, max: number, fallback: number): number => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

/**
 * Turn text (UTF-8, any language) into the QR module matrix. `true` = dark module.
 * Throws plain-language Errors for empty or over-long input.
 */
export function qrMatrix(text: string, level: QrErrorLevel = 'M'): boolean[][] {
  const clean = String(text ?? '').trim();
  if (!clean) throw new Error('Type something to turn into a QR code first.');
  const bytes = new TextEncoder().encode(clean);
  if (bytes.length > QR_MAX_BYTES) {
    throw new Error(`That text is too long for a QR code (${bytes.length} bytes). Keep it under ${QR_MAX_BYTES}.`);
  }
  // qrcode-generator treats one JS character as one byte, so pass the UTF-8 bytes as a binary string.
  let binary = '';
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  try {
    const qr = qrcode(0, level);
    qr.addData(binary, 'Byte');
    qr.make();
    const count = qr.getModuleCount();
    const rows: boolean[][] = [];
    for (let row = 0; row < count; row += 1) {
      const line: boolean[] = [];
      for (let col = 0; col < count; col += 1) line.push(qr.isDark(row, col));
      rows.push(line);
    }
    return rows;
  } catch {
    throw new Error('That text could not be encoded as a QR code. Try a shorter or simpler value.');
  }
}

/** Render a QR code as a crisp, standalone SVG (one path, no fonts, no scripts). */
export function qrSvg(text: string, options: QrOptions = {}): string {
  const level: QrErrorLevel = options.level && ['L', 'M', 'Q', 'H'].includes(options.level) ? options.level : 'M';
  const matrix = qrMatrix(text, level);
  const cell = Math.round(clampNumber(options.cellSize, 2, 24, 8));
  const margin = Math.round(clampNumber(options.margin, 0, 8, 4));
  const dark = normalizeHex(options.dark ?? '') ?? '#0b0b0e';
  const light = normalizeHex(options.light ?? '') ?? '#ffffff';
  const count = matrix.length;
  const dimension = (count + margin * 2) * cell;
  let path = '';
  matrix.forEach((row, r) => {
    row.forEach((isDark, c) => {
      if (!isDark) return;
      path += `M${(c + margin) * cell} ${(r + margin) * cell}h${cell}v${cell}h-${cell}z`;
    });
  });
  const label = String(text ?? '').trim().slice(0, 80).replace(/[<>&"]/g, ' ');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${dimension}" height="${dimension}" viewBox="0 0 ${dimension} ${dimension}" role="img" aria-label="QR code">` +
    `<rect width="${dimension}" height="${dimension}" fill="${light}"/>` +
    `<path d="${path}" fill="${dark}" shape-rendering="crispEdges"/>` +
    `<title>QR code: ${label}</title>` +
    `</svg>`
  );
}

/** Percent-encoded data URL for an SVG string, safe to use as an <img> source or on a canvas. */
export function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/* ------------------------------------------------------------------ Barcodes */

export const BARCODE_FORMATS: { id: string; label: string; hint: string }[] = [
  { id: 'CODE128', label: 'Code 128', hint: 'Any letters, digits and symbols — retail and logistics' },
  { id: 'EAN13', label: 'EAN-13', hint: '12 or 13 digits — retail products' },
  { id: 'EAN8', label: 'EAN-8', hint: '7 or 8 digits — small products' },
  { id: 'UPC', label: 'UPC-A', hint: '11 or 12 digits — North American retail' },
  { id: 'CODE39', label: 'Code 39', hint: 'Uppercase letters, digits and a few symbols' },
  { id: 'ITF14', label: 'ITF-14', hint: '13 or 14 digits — shipping cartons' },
];

export interface BarcodeSettings {
  format: string;
  width: number;
  height: number;
  displayValue: boolean;
  fontSize: number;
  margin: number;
  lineColor: string;
  background: string;
  textColor: string;
  textMargin: number;
}

/**
 * Settings for JsBarcode (which renders the bars in the browser). Validates the value for the chosen
 * format up front so the UI can explain problems before any drawing happens.
 */
export function barcodeSettings(value: string, options: { format?: string; height?: number; width?: number; dark?: string; light?: string; displayValue?: boolean } = {}): BarcodeSettings {
  const clean = String(value ?? '').trim();
  if (!clean) throw new Error('Type the value to turn into a barcode first.');
  const format = BARCODE_FORMATS.some((item) => item.id === options.format) ? (options.format as string) : 'CODE128';
  const digits = clean.replace(/\s+/g, '');
  if ((format === 'EAN13' && !/^\d{12,13}$/.test(digits)) || (format === 'EAN8' && !/^\d{7,8}$/.test(digits)) || (format === 'UPC' && !/^\d{11,12}$/.test(digits)) || (format === 'ITF14' && !/^\d{13,14}$/.test(digits))) {
    const need: Record<string, string> = { EAN13: '12 or 13 digits', EAN8: '7 or 8 digits', UPC: '11 or 12 digits', ITF14: '13 or 14 digits' };
    throw new Error(`${format} needs ${need[format]}.`);
  }
  if (clean.length > 80) throw new Error('That value is too long for a barcode (80 characters maximum).');
  return {
    format,
    width: clampNumber(options.width, 1, 5, 2),
    height: clampNumber(options.height, 30, 220, 96),
    displayValue: options.displayValue !== false,
    fontSize: 16,
    margin: 12,
    lineColor: normalizeHex(options.dark ?? '') ?? '#0b0b0e',
    background: normalizeHex(options.light ?? '') ?? '#ffffff',
    textColor: normalizeHex(options.dark ?? '') ?? '#0b0b0e',
    textMargin: 6,
  };
}

/* ------------------------------------------------------------------ Patterns */

export const ASSET_PATTERNS: { id: string; label: string }[] = [
  { id: 'dots', label: 'Dots' },
  { id: 'stripes', label: 'Stripes' },
  { id: 'diagonal', label: 'Diagonal' },
  { id: 'grid', label: 'Grid' },
  { id: 'checks', label: 'Checks' },
  { id: 'rings', label: 'Rings' },
  { id: 'waves', label: 'Waves' },
  { id: 'crosses', label: 'Crosses' },
  { id: 'triangles', label: 'Triangles' },
  { id: 'zigzag', label: 'Zigzag' },
  { id: 'scales', label: 'Scales' },
  { id: 'confetti', label: 'Confetti' },
];

export interface PatternOptions {
  fg?: string;
  bg?: string;
  /** Tile scale: 0.5–3 (default 1 → a 96-unit tile). */
  scale?: number;
  /** Output size in pixels, 120–1600 (default 480). */
  size?: number;
}

const round = (value: number): number => Math.round(value * 100) / 100;

/** Inner drawing of one seamless tile. Shapes that cross an edge are drawn outside and clipped by the pattern. */
function patternTileBody(kind: string, fg: string, tile: number, seed: number): string {
  const u = tile / 6;
  const T = round(tile);
  switch (kind) {
    case 'stripes':
      return `<rect x="0" y="0" width="${round(u)}" height="${T}" fill="${fg}"/><rect x="${round(3 * u)}" y="0" width="${round(u)}" height="${T}" fill="${fg}"/>`;
    case 'diagonal':
      return `<path d="M0 0 L${T} ${-T} M0 ${T} L${T} 0 M0 ${2 * T} L${T} ${T}" stroke="${fg}" stroke-width="${round(u * 1.6)}" fill="none"/>`;
    case 'grid':
      return `<path d="M${round(T / 2)} 0 V${T} M0 ${round(T / 2)} H${T}" stroke="${fg}" stroke-width="${round(u * 0.3)}" fill="none"/>`;
    case 'checks':
      return `<rect x="0" y="0" width="${round(T / 2)}" height="${round(T / 2)}" fill="${fg}"/><rect x="${round(T / 2)}" y="${round(T / 2)}" width="${round(T / 2)}" height="${round(T / 2)}" fill="${fg}"/>`;
    case 'rings':
      return `<g fill="none" stroke="${fg}" stroke-width="${round(u * 0.5)}"><circle cx="${round(u)}" cy="${round(u)}" r="${round(u * 1.1)}"/><circle cx="${round(4 * u)}" cy="${round(4 * u)}" r="${round(u * 1.1)}"/></g>`;
    case 'waves': {
      const a = u * 0.7;
      const wave = (y: number) => `M0 ${round(y)} q ${round(u / 2)} ${round(-2 * a)} ${round(u)} 0 t ${round(u)} 0 t ${round(u)} 0 t ${round(u)} 0 t ${round(u)} 0 t ${round(u)} 0`;
      return `<path d="${wave(1.5 * u)} ${wave(4.5 * u)}" fill="none" stroke="${fg}" stroke-width="${round(u * 0.45)}"/>`;
    }
    case 'crosses': {
      const arm = u * 0.95;
      const thick = u * 0.42;
      const cross = (cx: number, cy: number) =>
        `<rect x="${round(cx - arm)}" y="${round(cy - thick / 2)}" width="${round(arm * 2)}" height="${round(thick)}" fill="${fg}"/>` +
        `<rect x="${round(cx - thick / 2)}" y="${round(cy - arm)}" width="${round(thick)}" height="${round(arm * 2)}" fill="${fg}"/>`;
      return cross(u, u) + cross(4 * u, 4 * u) + cross(4 * u, u) + cross(u, 4 * u);
    }
    case 'triangles':
      return (
        `<path d="M0 ${round(2.5 * u)} L${round(1.5 * u)} ${round(0.5 * u)} L${round(3 * u)} ${round(2.5 * u)} Z M${round(3 * u)} ${round(2.5 * u)} L${round(4.5 * u)} ${round(0.5 * u)} L${round(6 * u)} ${round(2.5 * u)} Z" fill="${fg}"/>` +
        `<path d="M${round(1.5 * u)} ${round(3.5 * u)} L${round(3 * u)} ${round(5.5 * u)} L0 ${round(5.5 * u)} Z M${round(4.5 * u)} ${round(3.5 * u)} L${round(6 * u)} ${round(5.5 * u)} L${round(3 * u)} ${round(5.5 * u)} Z" fill="${fg}"/>`
      );
    case 'zigzag':
      return `<path d="M0 ${round(2 * u)} L${round(u)} ${round(u)} L${round(2 * u)} ${round(2 * u)} L${round(3 * u)} ${round(u)} L${round(4 * u)} ${round(2 * u)} L${round(5 * u)} ${round(u)} L${T} ${round(2 * u)} M0 ${round(5 * u)} L${round(u)} ${round(4 * u)} L${round(2 * u)} ${round(5 * u)} L${round(3 * u)} ${round(4 * u)} L${round(4 * u)} ${round(5 * u)} L${round(5 * u)} ${round(4 * u)} L${T} ${round(5 * u)}" fill="none" stroke="${fg}" stroke-width="${round(u * 0.4)}"/>`;
    case 'scales': {
      const r = round(1.5 * u);
      const row = (y: number) => `M0 ${round(y)} a${r} ${r} 0 0 1 ${round(3 * u)} 0 a${r} ${r} 0 0 1 ${round(3 * u)} 0`;
      return `<path d="${row(1.5 * u)} M${round(-1.5 * u)} ${round(4.5 * u)} a${r} ${r} 0 0 1 ${round(3 * u)} 0 a${r} ${r} 0 0 1 ${round(3 * u)} 0 a${r} ${r} 0 0 1 ${round(3 * u)} 0" fill="none" stroke="${fg}" stroke-width="${round(u * 0.35)}"/>`;
    }
    case 'confetti': {
      const rng = createRng(seed);
      let out = '';
      for (let i = 0; i < 18; i += 1) {
        const cx = rng() * tile;
        const cy = rng() * tile;
        const r = u * (0.16 + rng() * 0.3);
        const rot = Math.round(rng() * 180);
        if (rng() > 0.45) {
          out += `<circle cx="${round(cx)}" cy="${round(cy)}" r="${round(r)}" fill="${fg}"/>`;
        } else {
          out += `<rect x="${round(cx - r)}" y="${round(cy - r)}" width="${round(r * 2)}" height="${round(r * 2)}" rx="${round(r * 0.3)}" fill="${fg}" transform="rotate(${rot} ${round(cx)} ${round(cy)})"/>`;
        }
      }
      return out;
    }
    case 'dots':
    default:
      return `<circle cx="${round(u)}" cy="${round(u)}" r="${round(u * 0.9)}" fill="${fg}"/><circle cx="${round(5 * u)}" cy="${round(5 * u)}" r="${round(u * 0.9)}" fill="${fg}"/>`;
  }
}

/** A standalone SVG swatch of a seamless repeating pattern (background + foreground). */
export function patternSvg(kind: string, options: PatternOptions = {}): string {
  const id = ASSET_PATTERNS.some((item) => item.id === kind) ? kind : 'dots';
  const fg = normalizeHex(options.fg ?? '') ?? '#ff6a3d';
  const bg = normalizeHex(options.bg ?? '') ?? '#0b0b0e';
  const scale = clampNumber(options.scale, 0.5, 3, 1);
  const size = Math.round(clampNumber(options.size, 120, 1600, 480));
  const tile = Math.round(96 * scale);
  const body = patternTileBody(id, fg, tile, hashSeed(`${id}:${fg}:${bg}`));
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
    `<defs><pattern id="pf" width="${tile}" height="${tile}" patternUnits="userSpaceOnUse">` +
    `<rect width="${tile}" height="${tile}" fill="${bg}"/>${body}</pattern></defs>` +
    `<rect width="${size}" height="${size}" fill="url(#pf)"/></svg>`
  );
}

/* ------------------------------------------------------------------ Gradients */

export type GradientKind = 'linear' | 'radial';

export interface GradientStop {
  color: string;
  /** 0–100 */
  position: number;
}

export interface GradientSpec {
  kind: GradientKind;
  /** Degrees, used by linear gradients (0 = bottom → top, 90 = left → right). */
  angle: number;
  stops: GradientStop[];
}

/** Clamp, validate and sort gradient stops. Invalid colours are dropped; fewer than two valid stops throws. */
export function normalizeGradientStops(stops: GradientStop[]): GradientStop[] {
  const clean: GradientStop[] = [];
  for (const stop of Array.isArray(stops) ? stops : []) {
    const color = normalizeHex(stop?.color ?? '');
    if (!color) continue;
    clean.push({ color, position: Math.round(clampNumber(stop.position, 0, 100, 0)) });
  }
  if (clean.length < 2) throw new Error('A gradient needs at least two valid colour stops.');
  return clean.slice(0, 6).sort((a, b) => a.position - b.position);
}

/** CSS gradient string. Linear gradients use the exact `linear-gradient(Ndeg, #hex N%, …)` shape the editor's background parser understands. */
export function gradientCss(spec: GradientSpec): string {
  const stops = normalizeGradientStops(spec.stops);
  const list = stops.map((stop) => `${stop.color} ${stop.position}%`).join(', ');
  if (spec.kind === 'radial') return `radial-gradient(circle at 50% 50%, ${list})`;
  const angle = Math.round(clampNumber(spec.angle, -360, 360, 90));
  return `linear-gradient(${angle}deg, ${list})`;
}

/** A standalone SVG version of a gradient (for downloading or placing on the canvas). Linear only in the editor background parser; SVG supports both. */
export function gradientSvg(spec: GradientSpec, width = 1200, height = 800): string {
  const stops = normalizeGradientStops(spec.stops);
  const w = Math.round(clampNumber(width, 16, 4096, 1200));
  const h = Math.round(clampNumber(height, 16, 4096, 800));
  const stopTags = stops.map((stop) => `<stop offset="${stop.position}%" stop-color="${stop.color}"/>`).join('');
  let def: string;
  if (spec.kind === 'radial') {
    def = `<radialGradient id="g" cx="50%" cy="50%" r="71%">${stopTags}</radialGradient>`;
  } else {
    const rad = (clampNumber(spec.angle, -360, 360, 90) * Math.PI) / 180;
    // CSS angles: 0deg points up, 90deg points right. Map to unit-square gradient vector endpoints.
    const dx = Math.sin(rad);
    const dy = -Math.cos(rad);
    const x1 = round(0.5 - dx / 2);
    const y1 = round(0.5 - dy / 2);
    const x2 = round(0.5 + dx / 2);
    const y2 = round(0.5 + dy / 2);
    def = `<linearGradient id="g" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stopTags}</linearGradient>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><defs>${def}</defs><rect width="${w}" height="${h}" fill="url(#g)"/></svg>`;
}
