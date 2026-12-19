import { describe, expect, it } from 'vitest';
import {
  autoEnhancePixels,
  borderAverage,
  clampLab,
  computeAutoLevels,
  isLabNeutral,
  luminanceHistogram,
  removeBackgroundPixels,
  transparencyShare,
  type RGBAImage,
} from './image-ops';
import { DEFAULT_IMAGE_LAB } from '../editor/types';

function solid(width: number, height: number, r: number, g: number, b: number, a = 255): RGBAImage {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    data[i + 3] = a;
  }
  return { data, width, height };
}

function fillRect(image: RGBAImage, x0: number, y0: number, x1: number, y1: number, r: number, g: number, b: number): void {
  for (let y = y0; y < y1; y += 1) {
    for (let x = x0; x < x1; x += 1) {
      const i = (y * image.width + x) * 4;
      image.data[i] = r;
      image.data[i + 1] = g;
      image.data[i + 2] = b;
      image.data[i + 3] = 255;
    }
  }
}

const alphaAt = (image: RGBAImage, x: number, y: number) => image.data[(y * image.width + x) * 4 + 3];

describe('clampLab', () => {
  it('fills defaults and clamps every slider to its range', () => {
    expect(clampLab(undefined)).toEqual(DEFAULT_IMAGE_LAB);
    const clamped = clampLab({ brightness: 10 }, { brightness: 999, temperature: -500, gamma: 99, sharpen: -4, pixelate: 900, hue: 400 });
    expect(clamped.brightness).toBe(100);
    expect(clamped.temperature).toBe(-100);
    expect(clamped.gamma).toBe(2.2);
    expect(clamped.sharpen).toBe(0);
    expect(clamped.pixelate).toBe(80);
    expect(clamped.hue).toBe(180);
  });

  it('ignores non-numeric patches and knows the neutral state', () => {
    const lab = clampLab({ contrast: 20 }, { contrast: Number.NaN as unknown as number });
    expect(lab.contrast).toBe(20);
    expect(isLabNeutral(undefined)).toBe(true);
    expect(isLabNeutral({})).toBe(true);
    expect(isLabNeutral({ gamma: 1.4 })).toBe(false);
    expect(isLabNeutral({ temperature: 1 })).toBe(false);
  });
});

describe('histogram and auto levels', () => {
  it('counts only visible pixels', () => {
    const image = solid(4, 2, 255, 255, 255);
    image.data[3] = 0; // one transparent pixel
    const bins = luminanceHistogram(image);
    expect(bins[255]).toBe(7);
    expect(bins.reduce((sum, value) => sum + value, 0)).toBe(7);
  });

  it('finds the levels of a low-contrast image', () => {
    const image = solid(10, 10, 100, 100, 100);
    fillRect(image, 0, 0, 5, 10, 60, 60, 60);
    fillRect(image, 5, 0, 10, 5, 160, 160, 160);
    const levels = computeAutoLevels(image);
    expect(levels?.low).toBe(60);
    expect(levels?.high).toBe(160);
    expect(computeAutoLevels(solid(2, 2, 0, 0, 0, 0))).toBeNull();
  });
});

describe('autoEnhancePixels', () => {
  it('stretches dark and bright points towards the full range', () => {
    const image = solid(20, 20, 100, 100, 100);
    fillRect(image, 0, 0, 10, 20, 70, 70, 70);
    fillRect(image, 10, 0, 20, 10, 150, 150, 150);
    const result = autoEnhancePixels(image);
    expect(result.changed).toBe(true);
    const darkPixel = image.data[(19 * 20 + 0) * 4];
    const brightPixel = image.data[(0 * 20 + 19) * 4];
    expect(darkPixel).toBeLessThan(40);
    expect(brightPixel).toBeGreaterThan(215);
    expect(alphaAt(image, 0, 0)).toBe(255);
  });

  it('lifts muted colour without clipping', () => {
    const image = solid(8, 8, 120, 100, 90);
    fillRect(image, 0, 0, 4, 8, 60, 80, 100);
    autoEnhancePixels(image);
    for (let i = 0; i < image.data.length; i += 4) {
      expect(image.data[i]).toBeGreaterThanOrEqual(0);
      expect(image.data[i]).toBeLessThanOrEqual(255);
    }
    // The red and blue channels should now sit further apart (more saturation).
    const index = (0 * 8 + 6) * 4;
    expect(Math.abs(image.data[index] - image.data[index + 2])).toBeGreaterThan(8);
  });

  it('leaves a flat image alone and reports it', () => {
    const image = solid(6, 6, 128, 128, 128);
    const before = Array.from(image.data);
    const result = autoEnhancePixels(image);
    expect(result.changed).toBe(false);
    expect(Array.from(image.data)).toEqual(before);
  });
});

describe('background removal', () => {
  it('clears a solid border and keeps the subject', () => {
    const image = solid(30, 30, 250, 250, 250);
    fillRect(image, 10, 10, 20, 20, 200, 30, 30);
    const result = removeBackgroundPixels(image, { tolerance: 10, feather: 0 });
    expect(result.skipped).toBe(false);
    expect(result.removed).toBe(30 * 30 - 10 * 10);
    expect(alphaAt(image, 2, 2)).toBe(0);
    expect(alphaAt(image, 15, 15)).toBe(255);
    expect(alphaAt(image, 10, 10)).toBe(255);
    expect(transparencyShare(image)).toBeCloseTo(800 / 900, 3);
  });

  it('keeps slightly varying background connected to the edge', () => {
    const image = solid(20, 20, 240, 240, 240);
    fillRect(image, 0, 10, 20, 20, 228, 232, 236); // gradient half, within tolerance
    fillRect(image, 8, 6, 12, 12, 20, 20, 20);
    const result = removeBackgroundPixels(image, { tolerance: 15, feather: 0 });
    expect(result.skipped).toBe(false);
    expect(alphaAt(image, 15, 15)).toBe(0);
    expect(alphaAt(image, 9, 8)).toBe(255);
  });

  it('keeps any pixel that differs from the border when tolerance is zero', () => {
    const image = solid(16, 16, 255, 0, 0);
    fillRect(image, 4, 4, 12, 12, 254, 1, 0);
    const result = removeBackgroundPixels(image, { tolerance: 0, feather: 0 });
    expect(result.removed).toBe(16 * 16 - 8 * 8);
    expect(result.skipped).toBe(false);
    expect(alphaAt(image, 5, 5)).toBe(255);
    expect(alphaAt(image, 0, 0)).toBe(0);
  });

  it('refuses to erase an image whose border colour matches everything', () => {
    const image = solid(12, 12, 90, 120, 150);
    const result = removeBackgroundPixels(image, { tolerance: 50, feather: 0 });
    expect(result.skipped).toBe(true);
    expect(result.removed).toBe(0);
    expect(transparencyShare(image)).toBe(0);
  });

  it('feathers the cut edge without changing kept colours', () => {
    const image = solid(24, 24, 255, 255, 255);
    fillRect(image, 6, 6, 18, 18, 180, 40, 40);
    removeBackgroundPixels(image, { tolerance: 5, feather: 2 });
    const edge = alphaAt(image, 6, 12);
    const centre = alphaAt(image, 12, 12);
    expect(centre).toBe(255);
    expect(edge).toBeGreaterThan(0);
    expect(edge).toBeLessThan(255);
    const red = image.data[(12 * 24 + 12) * 4];
    expect(red).toBe(180);
  });

  it('samples the border colour average', () => {
    const image = solid(10, 10, 0, 0, 0);
    fillRect(image, 0, 0, 5, 10, 255, 255, 255);
    const avg = borderAverage(image);
    expect(avg?.r).toBeGreaterThan(80);
    expect(avg?.r).toBeLessThan(180);
  });
});
