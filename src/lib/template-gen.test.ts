import { describe, expect, test } from 'vitest';
import { buildGeneratedTemplate, GENERATED_SIZES, generateTemplates } from './template-gen';
import { TEMPLATE_CATEGORIES, type TemplateCategory, type TemplateDef } from './templates';

const COLOR = /^(#[0-9a-fA-F]{3,8}|rgba?\([\d\s.,%]+\)|hsla?\([\d\s.,%deg]+\)|transparent)$/;
const CATEGORIES = TEMPLATE_CATEGORIES.filter((item): item is TemplateCategory => item !== 'All');

function checkTemplate(template: TemplateDef) {
  const { width: W, height: H } = template;
  expect(template.width).toBeGreaterThanOrEqual(16);
  expect(template.height).toBeGreaterThanOrEqual(16);
  expect(template.width).toBeLessThanOrEqual(8000);
  expect(template.height).toBeLessThanOrEqual(8000);
  expect(COLOR.test(template.background), `${template.id} background`).toBe(true);
  expect(template.palette.length).toBeGreaterThanOrEqual(3);
  for (const color of template.palette) expect(color).toMatch(/^#[0-9a-fA-F]{3,8}$/);
  expect(template.elements.length, template.id).toBeGreaterThan(4);
  expect(template.title.length, template.id).toBeGreaterThan(2);
  expect(template.blurb.length, template.id).toBeGreaterThan(10);
  expect(template.id).toMatch(/^[a-z0-9-]+$/);
  for (const el of template.elements) {
    expect(['rect', 'ellipse', 'text', 'line'], template.id).toContain(el.type);
    const nums = [el.x, el.y, el.w, el.h];
    if (el.type === 'text') {
      expect([el.x, el.y, el.w, el.h, el.size ?? 0].every(Number.isFinite), `${template.id} text ${el.text}`).toBe(true);
      expect(typeof el.text).toBe('string');
      expect((el.text ?? '').length).toBeGreaterThan(0);
      expect(el.size ?? 0).toBeGreaterThan(4);
      // Text has to sit fully inside the artboard so nothing is cut off on export.
      expect(el.x, `${template.id} text x`).toBeGreaterThanOrEqual(0);
      expect(el.y, `${template.id} text y`).toBeGreaterThanOrEqual(0);
      expect(el.x + el.w, `${template.id} text right`).toBeLessThanOrEqual(W + 0.5);
      expect(el.y + el.h, `${template.id} text bottom`).toBeLessThanOrEqual(H + 0.5);
    } else {
      expect(nums.every(Number.isFinite), `${template.id} shape`).toBe(true);
    }
    // Decorative shapes may bleed off the edge (clipped on export) but must not fly away.
    expect(el.x).toBeGreaterThanOrEqual(-1);
    expect(el.y).toBeGreaterThanOrEqual(-1);
    expect(el.x + el.w).toBeLessThanOrEqual(W * 1.3 + 1);
    expect(el.y + el.h).toBeLessThanOrEqual(H * 1.3 + 1);
    if (el.fill !== undefined) expect(COLOR.test(el.fill), `${template.id} fill ${el.fill}`).toBe(true);
    if (el.stroke !== undefined) expect(COLOR.test(el.stroke), `${template.id} stroke ${el.stroke}`).toBe(true);
    if (el.opacity !== undefined) {
      expect(el.opacity).toBeGreaterThan(0);
      expect(el.opacity).toBeLessThanOrEqual(1);
    }
  }
}

describe('procedural template generator', () => {
  test('every category has a generated size preset', () => {
    expect(Object.keys(GENERATED_SIZES).sort()).toEqual([...CATEGORIES].sort());
    for (const category of CATEGORIES) {
      const [w, h] = GENERATED_SIZES[category];
      expect(w).toBeGreaterThanOrEqual(16);
      expect(h).toBeGreaterThanOrEqual(16);
      expect(w).toBeLessThanOrEqual(8000);
      expect(h).toBeLessThanOrEqual(8000);
    }
  });

  test('a full batch covers all fourteen categories with unique, valid templates', () => {
    const batch = generateTemplates({ seed: 20261219, count: 60 });
    expect(batch).toHaveLength(60);
    expect(new Set(batch.map((item) => item.id)).size).toBe(60);
    expect(new Set(batch.map((item) => item.category)).size).toBe(CATEGORIES.length);
    batch.forEach(checkTemplate);
  });

  test('every category produces valid designs across many seeds and layout variants', () => {
    for (const category of CATEGORIES) {
      for (let index = 0; index < 12; index += 1) {
        checkTemplate(buildGeneratedTemplate(category, 1000 + index * 7919, index));
      }
    }
  });

  test('is deterministic for the same seed and different for another seed', () => {
    const a = generateTemplates({ seed: 42, count: 8 });
    const b = generateTemplates({ seed: 42, count: 8 });
    const c = generateTemplates({ seed: 43, count: 8 });
    expect(a).toEqual(b);
    const fingerprint = (list: TemplateDef[]) => list.map((item) => `${item.background}|${item.elements.map((el) => el.fill ?? el.text ?? '').join(',')}`).join('\n');
    expect(fingerprint(a)).not.toBe(fingerprint(c));
    expect(a.map((item) => item.id)).not.toEqual(c.map((item) => item.id));
  });

  test('a single-category batch only uses that category and its preset size', () => {
    const batch = generateTemplates({ seed: 7, count: 24, category: 'Poster' });
    expect(batch).toHaveLength(24);
    expect(new Set(batch.map((item) => item.id)).size).toBe(24);
    for (const item of batch) {
      expect(item.category).toBe('Poster');
      expect([item.width, item.height]).toEqual(GENERATED_SIZES.Poster);
      checkTemplate(item);
    }
  });

  test('clamps count, falls back for unknown categories and handles odd seeds', () => {
    expect(generateTemplates({ count: 0 })).toHaveLength(1);
    expect(generateTemplates({ count: 999 })).toHaveLength(60);
    expect(generateTemplates()).toHaveLength(12);
    expect(generateTemplates({ count: Number.NaN, seed: Number.NaN })).toHaveLength(12);
    const odd = generateTemplates({ seed: -5, count: 3, category: 'Not a category' as TemplateCategory });
    odd.forEach(checkTemplate);
    expect(buildGeneratedTemplate('Nope' as TemplateCategory, 1, 0).category).toBe('Poster');
  });

  test('seeded batches actually vary palette, type and layout', () => {
    const batch = generateTemplates({ seed: 99, count: 40, category: 'Instagram post' });
    const backgrounds = new Set(batch.map((item) => item.background));
    const fonts = new Set(batch.flatMap((item) => item.elements.filter((el) => el.type === 'text').map((el) => el.font)));
    const blurbs = new Set(batch.map((item) => item.blurb));
    expect(backgrounds.size).toBeGreaterThanOrEqual(6);
    expect(fonts.size).toBeGreaterThanOrEqual(6);
    expect(blurbs.size).toBeGreaterThanOrEqual(4);
  });
});
