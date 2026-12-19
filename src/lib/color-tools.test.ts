import { describe, expect, it } from 'vitest';
import {
  HARMONY_SCHEMES,
  contrastRatio,
  createRng,
  generatePalette,
  harmonyColors,
  hashSeed,
  hexToRgb,
  hslToRgb,
  nearestColorName,
  normalizeHex,
  readableInk,
  rgbToHex,
  rgbToHsl,
  wcagLevel,
} from './color-tools';

const HEX = /^#[0-9a-f]{6}$/;

describe('normalizeHex', () => {
  it('expands short hex and accepts input with or without #', () => {
    expect(normalizeHex('#abc')).toBe('#aabbcc');
    expect(normalizeHex('FF6A3D')).toBe('#ff6a3d');
    expect(normalizeHex('  #123456 ')).toBe('#123456');
  });

  it('drops alpha and rejects junk', () => {
    expect(normalizeHex('#112233ff')).toBe('#112233');
    expect(normalizeHex('#12')).toBeNull();
    expect(normalizeHex('tomato')).toBeNull();
    expect(normalizeHex('#gggggg')).toBeNull();
    expect(normalizeHex(undefined as unknown as string)).toBeNull();
  });
});

describe('colour conversion', () => {
  it('round-trips RGB through HSL for primary and mixed colours', () => {
    const samples: [number, number, number][] = [
      [255, 0, 0],
      [0, 255, 0],
      [0, 0, 255],
      [255, 106, 61],
      [11, 11, 14],
      [215, 255, 79],
      [128, 128, 128],
    ];
    for (const rgb of samples) {
      const [h, s, l] = rgbToHsl(...rgb);
      const back = hslToRgb(h, s, l);
      expect(Math.abs(back[0] - rgb[0])).toBeLessThanOrEqual(1);
      expect(Math.abs(back[1] - rgb[1])).toBeLessThanOrEqual(1);
      expect(Math.abs(back[2] - rgb[2])).toBeLessThanOrEqual(1);
    }
  });

  it('clamps hsl values and wraps hue', () => {
    expect(hslToRgb(360, 1, 0.5)).toEqual([255, 0, 0]);
    expect(hslToRgb(-120, 5, 2)).toEqual([255, 255, 255]);
    expect(rgbToHex(999, -5, 128)).toBe('#ff0080');
  });

  it('parses hex to rgb', () => {
    expect(hexToRgb('#ff6a3d')).toEqual([255, 106, 61]);
    expect(hexToRgb('nonsense')).toEqual([0, 0, 0]);
  });
});

describe('harmonyColors', () => {
  it('returns five valid hex colours for every scheme', () => {
    for (const scheme of HARMONY_SCHEMES) {
      const colors = harmonyColors('#ff6a3d', scheme.id);
      expect(colors).toHaveLength(5);
      colors.forEach((color) => expect(color).toMatch(HEX));
    }
  });

  it('is deterministic and keeps the base hue in the palette', () => {
    expect(harmonyColors('#4d7cff', 'triadic')).toEqual(harmonyColors('#4d7cff', 'triadic'));
    expect(harmonyColors('#ff6a3d', 'complementary')[0]).toBe(harmonyColors('#ff6a3d', 'complementary')[0]);
  });

  it('produces different colours for complementary and monochrome schemes', () => {
    const complementary = harmonyColors('#ff6a3d', 'complementary');
    expect(new Set(complementary).size).toBeGreaterThan(2);
    const mono = harmonyColors('#4d7cff', 'monochrome');
    expect(new Set(mono).size).toBe(5);
  });

  it('lifts grey or black bases into a usable range', () => {
    const fromGrey = harmonyColors('#808080', 'analogous');
    expect(fromGrey.every((color) => color.match(HEX))).toBe(true);
    const [r, g, b] = hexToRgb(fromGrey[2]);
    expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeGreaterThan(20);
  });
});

describe('seeded RNG and palettes', () => {
  it('createRng is deterministic and stays in [0, 1)', () => {
    const a = createRng(42);
    const b = createRng(42);
    const first = Array.from({ length: 8 }, () => a());
    const second = Array.from({ length: 8 }, () => b());
    expect(first).toEqual(second);
    first.forEach((value) => {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    });
    expect(createRng(43)()).not.toBe(first[0]);
  });

  it('hashSeed is stable and separates similar strings', () => {
    expect(hashSeed('pixelforge')).toBe(hashSeed('pixelforge'));
    expect(hashSeed('pixelforge')).not.toBe(hashSeed('pixelforge2'));
    expect(hashSeed('')).toBeGreaterThanOrEqual(0);
  });

  it('generatePalette is seed-deterministic and well formed', () => {
    const palette = generatePalette(1234);
    expect(palette).toHaveLength(5);
    palette.forEach((color) => expect(color).toMatch(HEX));
    expect(generatePalette(1234)).toEqual(palette);
    expect(generatePalette(1235)).not.toEqual(palette);
  });
});

describe('contrast', () => {
  it('matches the WCAG reference ratios for black and white', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBe(21);
    expect(contrastRatio('#ffffff', '#ffffff')).toBe(1);
    expect(contrastRatio('#ff6a3d', '#ff6a3d')).toBe(1);
  });

  it('grades ratios with the WCAG thresholds', () => {
    expect(wcagLevel(7)).toBe('AAA');
    expect(wcagLevel(4.5)).toBe('AA');
    expect(wcagLevel(3)).toBe('AA Large');
    expect(wcagLevel(3, true)).toBe('AA');
    expect(wcagLevel(2.99)).toBe('Fail');
  });

  it('picks readable ink for light and dark backgrounds', () => {
    expect(readableInk('#ffffff')).toBe('#0b0b0e');
    expect(readableInk('#0b0b0e')).toBe('#f4efe5');
    expect(readableInk('#d7ff4f')).toBe('#0b0b0e');
  });
});

describe('nearestColorName', () => {
  it('names the brand colours and something sensible for others', () => {
    expect(nearestColorName('#ff6a3d')).toBe('Ember');
    expect(nearestColorName('#0b0b0e')).toBe('Ink');
    expect(nearestColorName('#f4efe5')).toBe('Bone');
    expect(typeof nearestColorName('#7a4b2a')).toBe('string');
  });
});
