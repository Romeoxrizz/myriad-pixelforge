import { describe, expect, test } from 'vitest';
import {
  AiError,
  extractJson,
  normalizeBaseUrl,
  sanitizeGeneratedDesign,
  sanitizePalette,
} from './ai';
import { FONT_FAMILIES } from '../lib/presets';

describe('normalizeBaseUrl', () => {
  test('trims whitespace and trailing slashes', () => {
    expect(normalizeBaseUrl('  https://api.openai.com/v1///  ')).toBe('https://api.openai.com/v1');
    expect(normalizeBaseUrl('http://localhost:11434/v1/')).toBe('http://localhost:11434/v1');
  });
});

describe('extractJson', () => {
  test('parses plain JSON', () => {
    expect(extractJson('{"a":1}')).toEqual({ a: 1 });
  });

  test('parses JSON inside a markdown fence', () => {
    expect(extractJson('Here you go:\n```json\n{"title":"Night"}\n```\nThanks!')).toEqual({ title: 'Night' });
  });

  test('parses JSON surrounded by prose', () => {
    expect(extractJson('Sure! {"colors":["#112233"]} hope that helps')).toEqual({ colors: ['#112233'] });
  });

  test('throws an AiError for unusable output', () => {
    expect(() => extractJson('no json here at all')).toThrow(AiError);
  });
});

describe('sanitizeGeneratedDesign', () => {
  const brand = { name: 'S', colors: ['#101010', '#fafafa', '#ff0066', '#00ccff'], headingFont: 'Syne', bodyFont: 'Manrope' };

  test('rejects non-object payloads', () => {
    expect(() => sanitizeGeneratedDesign(null, 1080, 1080)).toThrow(AiError);
    expect(() => sanitizeGeneratedDesign('oops', 1080, 1080)).toThrow(AiError);
  });

  test('drops unknown element types and empty text layers', () => {
    const design = sanitizeGeneratedDesign(
      {
        title: 'Test',
        elements: [
          { type: 'script', x: 0, y: 0, w: 10, h: 10 },
          { type: 'text', x: 10, y: 10, w: 500, h: 80, text: '   ' },
          { type: 'text', x: 10, y: 10, w: 500, h: 80, text: 'Hello' },
          { type: 'iframe', src: 'https://evil.example' },
        ],
      },
      1080,
      1080,
      brand,
    );
    expect(design.elements).toHaveLength(1);
    expect(design.elements[0].type).toBe('text');
    expect(design.elements[0].text).toBe('Hello');
  });

  test('throws when nothing usable remains', () => {
    expect(() => sanitizeGeneratedDesign({ elements: [{ type: 'rect', fill: '#fff' }].slice(0, 0) }, 800, 800)).toThrow(AiError);
    expect(() => sanitizeGeneratedDesign({ elements: [{ type: 'nope' }] }, 800, 800)).toThrow(AiError);
  });

  test('clamps coordinates, colours, fonts and counts', () => {
    const rawElements: Record<string, unknown>[] = Array.from({ length: 80 }, (_, index) => ({
      type: 'rect',
      x: -99999,
      y: 99999,
      w: 999999,
      h: -50,
      fill: index === 0 ? 'url(javascript:alert(1))' : '#abcdef',
      opacity: index === 0 ? 99 : -4,
      rx: 1e9,
    }));
    rawElements[1] = { type: 'text', x: 1, y: 1, w: 200, h: 50, text: 'A', font: 'Comic Sans MS', size: 1e6, weight: 123, fill: 'expression(alert(1))' };
    const design = sanitizeGeneratedDesign({ title: 'x'.repeat(500), background: 'javascript:evil', elements: rawElements }, 1000, 800, brand);
    expect(design.title.length).toBeLessThanOrEqual(80);
    expect(design.background).toBe(brand.colors[0]);
    expect(design.elements.length).toBeLessThanOrEqual(28);
    for (const element of design.elements) {
      expect(element.x).toBeGreaterThanOrEqual(-1000);
      expect(element.x).toBeLessThanOrEqual(2000);
      expect(element.y).toBeGreaterThanOrEqual(-800);
      expect(element.y).toBeLessThanOrEqual(1600);
      if (element.fill) expect(element.fill).toMatch(/^#[0-9a-fA-F]{3,8}$/);
      if (element.opacity !== undefined) {
        expect(element.opacity).toBeGreaterThanOrEqual(0.05);
        expect(element.opacity).toBeLessThanOrEqual(1);
      }
    }
    const text = design.elements.find((element) => element.type === 'text')!;
    expect(FONT_FAMILIES).toContain(text.font);
    expect([400, 500, 600, 700, 800, 900]).toContain(text.weight);
  });

  test('accepts an allow-listed gradient background', () => {
    const design = sanitizeGeneratedDesign(
      { title: 'Grad', background: 'linear-gradient(135deg, #111111 0%, #ff0066 100%)', elements: [{ type: 'ellipse', x: 0, y: 0, w: 200, h: 200, fill: '#00ccff' }] },
      1080,
      1080,
      brand,
    );
    expect(design.background).toBe('linear-gradient(135deg, #111111 0%, #ff0066 100%)');
    expect(design.title).toBe('Grad');
  });
});

describe('sanitizePalette', () => {
  test('normalises hex colours and caps the list at six', () => {
    const palette = sanitizePalette({ name: 'Dusk', colors: ['#aabbcc', '#112233', 'red', '#445566', '#778899', '#000000', '#ffffff'], rationale: 'Warm' });
    expect(palette.colors).toHaveLength(6);
    expect(palette.colors[0]).toBe('#AABBCC');
    expect(palette.name).toBe('Dusk');
  });

  test('throws when fewer than three valid colours are returned', () => {
    expect(() => sanitizePalette({ colors: ['#fff', '#000000'] })).toThrow(AiError);
    expect(() => sanitizePalette(null)).toThrow(AiError);
  });
});
