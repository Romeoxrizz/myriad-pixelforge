import { describe, expect, it } from 'vitest';
import {
  ASSET_PATTERNS,
  BARCODE_FORMATS,
  QR_MAX_BYTES,
  barcodeSettings,
  gradientCss,
  gradientSvg,
  normalizeGradientStops,
  patternSvg,
  qrMatrix,
  qrSvg,
  svgDataUrl,
} from './asset-generators';

describe('QR codes', () => {
  it('builds a square boolean matrix for short text', () => {
    const matrix = qrMatrix('https://example.com', 'M');
    expect(matrix.length).toBeGreaterThanOrEqual(21);
    matrix.forEach((row) => expect(row).toHaveLength(matrix.length));
    // Finder pattern corner: top-left module is dark.
    expect(matrix[0][0]).toBe(true);
  });

  it('uses a denser matrix for higher error correction and longer text', () => {
    const low = qrMatrix('hello world', 'L').length;
    const high = qrMatrix('hello world', 'H').length;
    expect(high).toBeGreaterThanOrEqual(low);
    expect(qrMatrix('a much longer piece of text to encode here', 'M').length).toBeGreaterThan(qrMatrix('hi', 'M').length);
  });

  it('renders a standalone SVG with crisp edges and sanitised colours', () => {
    const svg = qrSvg('PIXELFORGE', { cellSize: 6, margin: 2, dark: 'red', light: '#fff' });
    expect(svg.startsWith('<svg ')).toBe(true);
    expect(svg).toContain('shape-rendering="crispEdges"');
    // Invalid colour falls back to ink; short hex expands.
    expect(svg).toContain('fill="#0b0b0e"');
    expect(svg).toContain('fill="#ffffff"');
    // 21 modules + 2×2 margin = 25 modules × 6 px = 150.
    expect(svg).toContain('width="150"');
    expect(svg).toContain('viewBox="0 0 150 150"');
    expect(svg).not.toContain('<script');
  });

  it('encodes non-Latin text and rejects empty or over-long input', () => {
    expect(() => qrMatrix('こんにちは世界')).not.toThrow();
    expect(() => qrMatrix('   ')).toThrow(/Type something/i);
    expect(() => qrMatrix('x'.repeat(QR_MAX_BYTES + 1))).toThrow(/too long/i);
  });

  it('turns SVG into a data URL', () => {
    expect(svgDataUrl('<svg></svg>')).toBe('data:image/svg+xml;charset=utf-8,%3Csvg%3E%3C%2Fsvg%3E');
  });
});

describe('barcodes', () => {
  it('returns sensible JsBarcode settings with sanitised colours', () => {
    const settings = barcodeSettings('PIXELFORGE-01', { format: 'CODE128', dark: '#ff6a3d', light: '#0b0b0e' });
    expect(settings.format).toBe('CODE128');
    expect(settings.lineColor).toBe('#ff6a3d');
    expect(settings.background).toBe('#0b0b0e');
    expect(settings.displayValue).toBe(true);
  });

  it('falls back to Code 128 for unknown formats', () => {
    expect(barcodeSettings('abc', { format: 'NOT-A-FORMAT' }).format).toBe('CODE128');
    expect(BARCODE_FORMATS.map((item) => item.id)).toContain('EAN13');
  });

  it('validates values for the chosen format', () => {
    expect(barcodeSettings('590123412345', { format: 'EAN13' }).format).toBe('EAN13');
    expect(() => barcodeSettings('12345', { format: 'EAN13' })).toThrow(/12 or 13 digits/);
    expect(() => barcodeSettings('1234567', { format: 'EAN8' })).not.toThrow();
    expect(() => barcodeSettings('12345678901', { format: 'UPC' })).not.toThrow();
    expect(() => barcodeSettings('   ')).toThrow(/Type the value/i);
    expect(() => barcodeSettings('x'.repeat(81))).toThrow(/too long/i);
  });
});

describe('patterns', () => {
  it('renders every pattern as an SVG with a tiling pattern definition', () => {
    for (const pattern of ASSET_PATTERNS) {
      const svg = patternSvg(pattern.id, { fg: '#d7ff4f', bg: '#0b0b0e', scale: 1, size: 240 });
      expect(svg.startsWith('<svg ')).toBe(true);
      expect(svg).toContain('<pattern id="pf"');
      expect(svg).toMatch(/(fill|stroke)="#d7ff4f"/);
      expect(svg).toContain('fill="#0b0b0e"');
      expect(svg).toContain('width="240"');
      expect(svg).not.toContain('<script');
      expect(svg).not.toContain('undefined');
      expect(svg).not.toContain('NaN');
    }
  });

  it('falls back for unknown patterns and invalid colours', () => {
    const svg = patternSvg('not-a-pattern', { fg: 'javascript:alert(1)', bg: '#123' });
    expect(svg).toContain('fill="#ff6a3d"');
    expect(svg).toContain('fill="#112233"');
    expect(svg).not.toContain('javascript');
  });

  it('scales the tile and is deterministic', () => {
    const a = patternSvg('confetti', { scale: 1 });
    expect(patternSvg('confetti', { scale: 1 })).toBe(a);
    expect(patternSvg('dots', { scale: 2 })).toContain('width="192" height="192"');
    const big = patternSvg('dots', { size: 5000 });
    expect(big).toContain('width="1600"');
  });
});

describe('gradients', () => {
  it('builds a linear CSS gradient the editor background parser accepts', () => {
    const css = gradientCss({ kind: 'linear', angle: 135, stops: [{ color: '#FF6A3D', position: 0 }, { color: '#d7ff4f', position: 100 }] });
    expect(css).toBe('linear-gradient(135deg, #ff6a3d 0%, #d7ff4f 100%)');
    // Same shape the engine's background parser expects: `linear-gradient(<angle>deg, <#hex> <n>%, …)`.
    const match = /^linear-gradient\(([-\d.]+)deg,(.*)\)$/.exec(css);
    expect(match?.[1]).toBe('135');
    for (const part of (match?.[2] ?? '').split(',')) {
      expect(part).toMatch(/^\s*#[0-9a-f]{6}\s+[\d.]+%\s*$/);
    }
  });

  it('sorts stops, clamps positions and drops invalid colours', () => {
    const stops = normalizeGradientStops([
      { color: '#fff', position: 300 },
      { color: 'nope', position: 10 },
      { color: '#000', position: -5 },
    ]);
    expect(stops).toEqual([
      { color: '#000000', position: 0 },
      { color: '#ffffff', position: 100 },
    ]);
  });

  it('rejects gradients with fewer than two valid stops', () => {
    expect(() => normalizeGradientStops([{ color: '#000', position: 0 }, { color: 'zzz', position: 50 }])).toThrow(/two valid colour stops/i);
    expect(() => normalizeGradientStops([])).toThrow(/two valid colour stops/i);
  });

  it('builds radial CSS and SVG versions', () => {
    const spec = { kind: 'radial' as const, angle: 0, stops: [{ color: '#ff6a3d', position: 0 }, { color: '#0b0b0e', position: 100 }] };
    expect(gradientCss(spec)).toBe('radial-gradient(circle at 50% 50%, #ff6a3d 0%, #0b0b0e 100%)');
    const svg = gradientSvg(spec, 300, 200);
    expect(svg).toContain('<radialGradient id="g"');
    expect(svg).toContain('width="300" height="200"');
    const linear = gradientSvg({ kind: 'linear', angle: 90, stops: spec.stops });
    expect(linear).toContain('<linearGradient id="g" x1="0" y1="0.5" x2="1" y2="0.5">');
  });
});
