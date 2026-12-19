import { DEFAULT_IMAGE_LAB, type ImageLab } from '../editor/types';

/**
 * Pure, dependency-free pixel operations used by the Photo Lab and the
 * background remover. Everything works on RGBA byte arrays so it can be unit
 * tested in Node and runs identically in the browser.
 */

export interface RGBAImage {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/** Inclusive [min, max] bounds for every Photo Lab slider. */
export const LAB_RANGES: Record<keyof ImageLab, [number, number]> = {
  brightness: [-100, 100],
  contrast: [-100, 100],
  saturation: [-100, 100],
  hue: [-180, 180],
  exposure: [-100, 100],
  blur: [0, 100],
  noise: [0, 40],
  pixelate: [0, 80],
  temperature: [-100, 100],
  gamma: [0.2, 2.2],
  sharpen: [0, 100],
};

const LAB_KEYS = Object.keys(DEFAULT_IMAGE_LAB) as (keyof ImageLab)[];

function finiteOr(value: unknown, fallback: number): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

/** Merge a lab patch onto a base and clamp every value into its allowed range. */
export function clampLab(base: Partial<ImageLab> | undefined, patch: Partial<ImageLab> = {}): ImageLab {
  const merged: Record<string, number> = { ...DEFAULT_IMAGE_LAB, ...(base ?? {}) };
  for (const key of LAB_KEYS) {
    const [min, max] = LAB_RANGES[key];
    const baseValue = finiteOr(merged[key], DEFAULT_IMAGE_LAB[key]);
    const raw = key in patch && patch[key] !== undefined ? finiteOr(patch[key], baseValue) : baseValue;
    merged[key] = Math.min(max, Math.max(min, raw));
  }
  return merged as unknown as ImageLab;
}

/** True when every slider sits on its neutral default. */
export function isLabNeutral(lab: Partial<ImageLab> | undefined): boolean {
  const clamped = clampLab(lab);
  return LAB_KEYS.every((key) => Math.abs(clamped[key] - DEFAULT_IMAGE_LAB[key]) < 1e-6);
}

/** 256-bin histogram of perceptual luminance over pixels with alpha > 16. */
export function luminanceHistogram(image: RGBAImage): Uint32Array {
  const bins = new Uint32Array(256);
  const { data } = image;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] <= 16) continue;
    const luma = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    bins[Math.max(0, Math.min(255, Math.round(luma)))] += 1;
  }
  return bins;
}

/**
 * Levels to stretch to for auto-enhance: the luminance values at the 0.5% and 99.5%
 * percentiles of the visible pixels. Returns null when nothing is visible.
 */
export function computeAutoLevels(image: RGBAImage, clip = 0.005): { low: number; high: number; pixels: number } | null {
  const bins = luminanceHistogram(image);
  let pixels = 0;
  for (let i = 0; i < 256; i += 1) pixels += bins[i];
  if (pixels === 0) return null;
  const cutoff = pixels * clip;
  let low = 0;
  let high = 255;
  let acc = 0;
  for (let i = 0; i < 256; i += 1) {
    acc += bins[i];
    if (acc > cutoff) {
      low = i;
      break;
    }
  }
  acc = 0;
  for (let i = 255; i >= 0; i -= 1) {
    acc += bins[i];
    if (acc > cutoff) {
      high = i;
      break;
    }
  }
  return { low, high, pixels };
}

export interface AutoEnhanceResult {
  changed: boolean;
  low: number;
  high: number;
}

/**
 * Auto-enhance: stretch levels so the darkest tones reach near black and the brightest
 * reach near white (capped to avoid blown highlights), then lift saturation slightly.
 * Mutates the pixel data in place and leaves alpha untouched.
 */
export function autoEnhancePixels(image: RGBAImage, strength = 1): AutoEnhanceResult {
  const levels = computeAutoLevels(image);
  if (!levels) return { changed: false, low: 0, high: 255 };
  const { low, high } = levels;
  const span = high - low;
  if (span < 8) return { changed: false, low, high };
  const amount = Math.min(1, Math.max(0, strength));
  const targetLow = low + span * 0.02 * (1 - 0.5 * amount);
  const targetHigh = high - span * 0.02 * (1 - 0.5 * amount);
  const range = Math.max(1, targetHigh - targetLow);
  const scale = 255 / range;
  const saturation = 1 + 0.14 * amount;
  const { data } = image;
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a === 0) continue;
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];
    // Levels stretch, blended by strength so the result never looks harsh.
    r = r + (Math.min(255, Math.max(0, (r - targetLow) * scale)) - r) * amount;
    g = g + (Math.min(255, Math.max(0, (g - targetLow) * scale)) - g) * amount;
    b = b + (Math.min(255, Math.max(0, (b - targetLow) * scale)) - b) * amount;
    // Slight vibrance-style lift, stronger on muted pixels than already-saturated ones.
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const existing = max <= 0 ? 0 : (max - min) / max;
    const sat = saturation - 0.14 * amount * existing;
    data[i] = Math.max(0, Math.min(255, Math.round(luma + (r - luma) * sat)));
    data[i + 1] = Math.max(0, Math.min(255, Math.round(luma + (g - luma) * sat)));
    data[i + 2] = Math.max(0, Math.min(255, Math.round(luma + (b - luma) * sat)));
  }
  return { changed: true, low, high };
}

/** Average colour of the visible border pixels of an image. */
export function borderAverage(image: RGBAImage): { r: number; g: number; b: number } | null {
  const { data, width, height } = image;
  let r = 0;
  let g = 0;
  let b = 0;
  let count = 0;
  const add = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    if (data[i + 3] < 128) return;
    r += data[i];
    g += data[i + 1];
    b += data[i + 2];
    count += 1;
  };
  for (let x = 0; x < width; x += 1) {
    add(x, 0);
    add(x, height - 1);
  }
  for (let y = 1; y < height - 1; y += 1) {
    add(0, y);
    add(width - 1, y);
  }
  if (count === 0) return null;
  return { r: r / count, g: g / count, b: b / count };
}

export interface RemoveBackgroundOptions {
  /** 0–100. How far a pixel's colour may sit from the border colour and still count as background. */
  tolerance?: number;
  /** 0–6. Softens the cut edge by this many pixels. */
  feather?: number;
}

export interface RemoveBackgroundResult {
  removed: number;
  total: number;
  /** True when the operation was skipped because it would erase almost the whole image. */
  skipped: boolean;
}

/**
 * Local, heuristic background removal: flood-fills inward from the image border and
 * clears every pixel connected to the edge whose colour is within `tolerance` of the
 * average border colour. Works best on plain, fairly even backgrounds (product shots,
 * headshots, graphics on solid colour). Complex scenes need a real segmentation model.
 * Mutates alpha in place and never touches colour channels.
 */
export function removeBackgroundPixels(image: RGBAImage, options: RemoveBackgroundOptions = {}): RemoveBackgroundResult {
  const { data, width, height } = image;
  const total = width * height;
  const tolerance = Math.min(100, Math.max(0, finiteOr(options.tolerance, 28)));
  const feather = Math.min(6, Math.max(0, Math.round(finiteOr(options.feather, 1))));
  const bg = borderAverage(image);
  if (!bg || total === 0) return { removed: 0, total, skipped: true };
  const maxDist = (tolerance / 100) * 441.67;
  const limit = maxDist * maxDist;
  // `seen` de-duplicates the flood fill; `cleared` records only pixels that really are background.
  const seen = new Uint8Array(total);
  const cleared = new Uint8Array(total);
  const stack = new Int32Array(total);
  let top = 0;
  const nearBg = (index: number): boolean => {
    const i = index * 4;
    if (data[i + 3] === 0) return true;
    const dr = data[i] - bg.r;
    const dg = data[i + 1] - bg.g;
    const db = data[i + 2] - bg.b;
    return dr * dr + dg * dg + db * db <= limit;
  };
  const push = (index: number) => {
    if (index < 0 || index >= total || seen[index]) return;
    seen[index] = 1;
    if (!nearBg(index)) return;
    cleared[index] = 1;
    stack[top++] = index;
  };
  for (let x = 0; x < width; x += 1) {
    push(x);
    push((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y += 1) {
    push(y * width);
    push(y * width + width - 1);
  }
  while (top > 0) {
    const index = stack[--top];
    const x = index % width;
    const y = (index - x) / width;
    if (x > 0) push(index - 1);
    if (x < width - 1) push(index + 1);
    if (y > 0) push(index - width);
    if (y < height - 1) push(index + width);
  }
  let removed = 0;
  for (let index = 0; index < total; index += 1) {
    if (cleared[index] && data[index * 4 + 3] > 0) removed += 1;
  }
  // Safety: refusing to erase nearly the whole image protects against a border colour that matches everything.
  // Nothing is modified until this check passes.
  if (removed === 0) return { removed: 0, total, skipped: false };
  if (removed / total > 0.985) return { removed: 0, total, skipped: true };
  for (let index = 0; index < total; index += 1) {
    if (cleared[index]) data[index * 4 + 3] = 0;
  }
  if (feather > 0) featherAlphaEdge(image, cleared, feather);
  return { removed, total, skipped: false };
}

/** Soften the alpha boundary between cleared (visited) and kept pixels by box-blurring it. */
function featherAlphaEdge(image: RGBAImage, cleared: Uint8Array, radius: number): void {
  const { width, height } = image;
  const alpha = new Uint8ClampedArray(width * height);
  for (let i = 0; i < alpha.length; i += 1) alpha[i] = image.data[i * 4 + 3];
  // Only blur pixels near the cut so interior transparency and solid areas stay crisp.
  const near = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x;
      const own = cleared[index];
      let edge = false;
      for (let dy = -radius; dy <= radius && !edge; dy += 1) {
        const yy = y + dy;
        if (yy < 0 || yy >= height) continue;
        for (let dx = -radius; dx <= radius; dx += 1) {
          const xx = x + dx;
          if (xx < 0 || xx >= width) continue;
          if (Boolean(cleared[yy * width + xx]) !== Boolean(own)) {
            edge = true;
            break;
          }
        }
      }
      if (edge) near[index] = 1;
    }
  }
  for (let pass = 0; pass < radius; pass += 1) {
    const next = new Uint8ClampedArray(alpha);
    for (let y = 1; y < height - 1; y += 1) {
      for (let x = 1; x < width - 1; x += 1) {
        const index = y * width + x;
        if (!near[index]) continue;
        const sum =
          alpha[index - width - 1] + alpha[index - width] + alpha[index - width + 1] +
          alpha[index - 1] + alpha[index] + alpha[index + 1] +
          alpha[index + width - 1] + alpha[index + width] + alpha[index + width + 1];
        next[index] = Math.round(sum / 9);
      }
    }
    alpha.set(next);
  }
  for (let i = 0; i < alpha.length; i += 1) image.data[i * 4 + 3] = near[i] ? alpha[i] : image.data[i * 4 + 3];
}

/** Share of fully transparent pixels, 0–1. Used to describe the result of background removal. */
export function transparencyShare(image: RGBAImage): number {
  let clear = 0;
  const total = image.width * image.height;
  for (let i = 3; i < image.data.length; i += 4) if (image.data[i] < 8) clear += 1;
  return total === 0 ? 0 : clear / total;
}
