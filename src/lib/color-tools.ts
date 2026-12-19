/** Colour maths used by the Asset Studio: harmonies, seeded palettes, contrast checks. Pure functions, no DOM. */

export type HarmonyScheme = 'analogous' | 'complementary' | 'triadic' | 'split' | 'tetradic' | 'monochrome';

export const HARMONY_SCHEMES: { id: HarmonyScheme; label: string; hint: string }[] = [
  { id: 'analogous', label: 'Analogous', hint: 'Neighbours on the colour wheel — calm and cohesive' },
  { id: 'complementary', label: 'Complementary', hint: 'Opposites — maximum contrast' },
  { id: 'triadic', label: 'Triadic', hint: 'Three evenly spaced hues — vivid but balanced' },
  { id: 'split', label: 'Split complement', hint: 'Two neighbours of the opposite hue — lively, less loud' },
  { id: 'tetradic', label: 'Tetradic', hint: 'Four hues in two complementary pairs' },
  { id: 'monochrome', label: 'Monochrome', hint: 'One hue, five values' },
];

/** Accepts `#abc`, `abc`, `#aabbcc`, `aabbcc`, `#aabbccdd` (alpha dropped). Returns `#rrggbb` or null. */
export function normalizeHex(input: string): string | null {
  if (typeof input !== 'string') return null;
  let value = input.trim().replace(/^#/, '').toLowerCase();
  if (/^[0-9a-f]{3}$/.test(value)) value = value.split('').map((ch) => ch + ch).join('');
  else if (/^[0-9a-f]{8}$/.test(value)) value = value.slice(0, 6);
  if (!/^[0-9a-f]{6}$/.test(value)) return null;
  return `#${value}`;
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = normalizeHex(hex) ?? '#000000';
  return [parseInt(clean.slice(1, 3), 16), parseInt(clean.slice(3, 5), 16), parseInt(clean.slice(5, 7), 16)];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const part = (value: number) => Math.round(Math.min(255, Math.max(0, Number.isFinite(value) ? value : 0))).toString(16).padStart(2, '0');
  return `#${part(r)}${part(g)}${part(b)}`;
}

/** RGB (0–255) to HSL with h in 0–360, s and l in 0–1. */
export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
  else if (max === gn) h = ((bn - rn) / d + 2) * 60;
  else h = ((rn - gn) / d + 4) * 60;
  return [h, s, l];
}

/** HSL (h in degrees, s and l in 0–1) to RGB (0–255). */
export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.min(1, Math.max(0, s));
  const lum = Math.min(1, Math.max(0, l));
  const c = (1 - Math.abs(2 * lum - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lum - c / 2;
  let rgb: [number, number, number];
  if (hue < 60) rgb = [c, x, 0];
  else if (hue < 120) rgb = [x, c, 0];
  else if (hue < 180) rgb = [0, c, x];
  else if (hue < 240) rgb = [0, x, c];
  else if (hue < 300) rgb = [x, 0, c];
  else rgb = [c, 0, x];
  return [Math.round((rgb[0] + m) * 255), Math.round((rgb[1] + m) * 255), Math.round((rgb[2] + m) * 255)];
}

const RECIPES: Record<HarmonyScheme, { offset: number; lum: number }[]> = {
  analogous: [
    { offset: -40, lum: 0 },
    { offset: -20, lum: 0 },
    { offset: 0, lum: 0 },
    { offset: 20, lum: 0 },
    { offset: 40, lum: 0 },
  ],
  complementary: [
    { offset: 0, lum: 0 },
    { offset: 180, lum: 0 },
    { offset: 0, lum: 0.16 },
    { offset: 180, lum: 0.16 },
    { offset: 0, lum: -0.18 },
  ],
  triadic: [
    { offset: 0, lum: 0 },
    { offset: 120, lum: 0 },
    { offset: 240, lum: 0 },
    { offset: 120, lum: 0.18 },
    { offset: 240, lum: -0.16 },
  ],
  split: [
    { offset: 0, lum: 0 },
    { offset: 150, lum: 0 },
    { offset: 210, lum: 0 },
    { offset: 150, lum: 0.18 },
    { offset: 210, lum: -0.16 },
  ],
  tetradic: [
    { offset: 0, lum: 0 },
    { offset: 90, lum: 0 },
    { offset: 180, lum: 0 },
    { offset: 270, lum: 0 },
    { offset: 0, lum: -0.2 },
  ],
  monochrome: [
    { offset: 0, lum: -0.26 },
    { offset: 0, lum: -0.13 },
    { offset: 0, lum: 0 },
    { offset: 0, lum: 0.14 },
    { offset: 0, lum: 0.28 },
  ],
};

/**
 * Build a five-colour palette from a base colour and a harmony scheme.
 * Colours stay inside a comfortable screen range (lightness 0.14–0.86) so no swatch turns pure black or white.
 */
export function harmonyColors(baseHex: string, scheme: HarmonyScheme): string[] {
  const [r, g, b] = hexToRgb(baseHex);
  const [h, s, l] = rgbToHsl(r, g, b);
  // Very dark or grey bases give dull harmonies; nudge saturation/lightness into a workable range.
  const sat = Math.min(0.88, Math.max(0.38, s < 0.12 ? 0.6 : s));
  const lum = Math.min(0.64, Math.max(0.36, l));
  const recipe = RECIPES[scheme] ?? RECIPES.analogous;
  return recipe.map(({ offset, lum: shift }) => {
    const [nr, ng, nb] = hslToRgb(h + offset, sat, Math.min(0.86, Math.max(0.14, lum + shift)));
    return rgbToHex(nr, ng, nb);
  });
}

/** Small, fast, deterministic PRNG (mulberry32). Same seed → same sequence, which keeps generated designs repeatable. */
export function createRng(seed: number): () => number {
  let state = (Math.floor(Number.isFinite(seed) ? seed : 1) >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stable 32-bit hash of a string (FNV-1a), handy for turning an id or prompt into a seed. */
export function hashSeed(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Generate a five-colour palette from a numeric seed. Deterministic: the same seed always gives the same palette. */
export function generatePalette(seed: number): string[] {
  const rng = createRng(seed);
  const hue = Math.floor(rng() * 360);
  const sat = 0.52 + rng() * 0.34;
  const lum = 0.4 + rng() * 0.2;
  const [r, g, b] = hslToRgb(hue, sat, lum);
  const base = rgbToHex(r, g, b);
  const schemes = HARMONY_SCHEMES.map((item) => item.id);
  const scheme = schemes[Math.floor(rng() * schemes.length)] ?? 'analogous';
  return harmonyColors(base, scheme);
}

/** A fresh seed for "shuffle" actions. Not deterministic by design. */
export function randomSeed(): number {
  return Math.floor(Math.random() * 0xffffffff) >>> 0;
}

/** WCAG relative luminance of a colour (0 = black, 1 = white). */
export function relativeLuminance(hex: string): number {
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG contrast ratio between two colours, from 1 (identical) to 21 (black on white). */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

export type WcagLevel = 'AAA' | 'AA' | 'AA Large' | 'Fail';

/** WCAG 2.x grade for a contrast ratio. `largeText` uses the 3:1 thresholds for text ≥ 18.66 px bold or 24 px. */
export function wcagLevel(ratio: number, largeText = false): WcagLevel {
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  if (ratio >= 3) return largeText ? 'AA' : 'AA Large';
  return 'Fail';
}

/** Pick the ink that reads most comfortably on a background: PIXELFORGE ink or bone. */
export function readableInk(backgroundHex: string): '#0b0b0e' | '#f4efe5' {
  return contrastRatio(backgroundHex, '#f4efe5') >= contrastRatio(backgroundHex, '#0b0b0e') ? '#f4efe5' : '#0b0b0e';
}

const NAMED_COLORS: [string, string][] = [
  ['Ink', '#0b0b0e'],
  ['Bone', '#f4efe5'],
  ['Ember', '#ff6a3d'],
  ['Volt', '#d7ff4f'],
  ['Cobalt', '#1637d8'],
  ['Sky', '#4d7cff'],
  ['Aubergine', '#3b1d5a'],
  ['Blush', '#f6c9c0'],
  ['Sand', '#d9b88f'],
  ['Forest', '#143d2b'],
  ['Moss', '#6f8f3a'],
  ['Teal', '#1f8a8a'],
  ['Rose', '#e0476f'],
  ['Gold', '#e7b44a'],
  ['Slate', '#59606f'],
  ['Plum', '#8a3b74'],
  ['Coral', '#ff8a6b'],
  ['Mint', '#8ff0d0'],
];

/** Closest well-known colour name for a hex value (simple RGB distance). */
export function nearestColorName(hex: string): string {
  const [r, g, b] = hexToRgb(hex);
  let best = NAMED_COLORS[0][0];
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const [name, value] of NAMED_COLORS) {
    const [nr, ng, nb] = hexToRgb(value);
    // Weighted to echo how the eye ranks green, then red, then blue.
    const distance = 2 * (r - nr) ** 2 + 4 * (g - ng) ** 2 + 3 * (b - nb) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = name;
    }
  }
  return best;
}
