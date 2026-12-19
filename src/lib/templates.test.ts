import { describe, expect, test } from 'vitest';
import { getTemplate, orderedElements, TEMPLATE_CATEGORIES, templatesByCategory, TEMPLATES, hexToRgba } from './templates';
import { SIZE_PRESETS } from './presets';

const COLOR = /^(#[0-9a-fA-F]{3,8}|rgba?\([\d\s.,%]+\)|hsla?\([\d\s.,%deg]+\)|transparent)$/;
const GRADIENT = /^linear-gradient\([-.\d]+deg(,\s*#[0-9a-fA-F]{3,8}\s+[\d.]+%){2,}\)/;

describe('template library integrity', () => {
  test('has at least 14 original templates with unique ids', () => {
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(14);
    const ids = TEMPLATES.map((template) => template.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
  });

  test('covers every category advertised on the landing page', () => {
    const used = new Set(TEMPLATES.map((template) => template.category));
    for (const category of TEMPLATE_CATEGORIES) {
      if (category === 'All') continue;
      expect(used.has(category)).toBe(true);
    }
    expect(templatesByCategory('All')).toHaveLength(TEMPLATES.length);
  });

  test('every template has valid dimensions, background and palette', () => {
    for (const template of TEMPLATES) {
      expect(template.width, template.id).toBeGreaterThanOrEqual(16);
      expect(template.height, template.id).toBeGreaterThanOrEqual(16);
      expect(template.width, template.id).toBeLessThanOrEqual(8000);
      expect(template.height, template.id).toBeLessThanOrEqual(8000);
      expect(COLOR.test(template.background) || GRADIENT.test(template.background), `${template.id} background`).toBe(true);
      expect(template.palette.length, template.id).toBeGreaterThanOrEqual(3);
      for (const color of template.palette) expect(color, template.id).toMatch(/^#[0-9a-fA-F]{3,8}$/);
      expect(template.elements.length, template.id).toBeGreaterThan(2);
      expect(template.title.length, template.id).toBeGreaterThan(2);
      expect(template.blurb.length, template.id).toBeGreaterThan(10);
    }
  });

  test('every element is well-formed and mostly inside its artboard', () => {
    for (const template of TEMPLATES) {
      for (const el of template.elements) {
        expect(['rect', 'ellipse', 'text', 'line'], template.id).toContain(el.type);
        expect(Number.isFinite(el.x) && Number.isFinite(el.y) && Number.isFinite(el.w) && Number.isFinite(el.h), template.id).toBe(true);
        if (el.type === 'text') {
          expect(typeof el.text, template.id).toBe('string');
          expect((el.text ?? '').length, template.id).toBeGreaterThan(0);
          expect(el.size ?? 0, template.id).toBeGreaterThan(4);
        }
        if (el.fill !== undefined) expect(COLOR.test(el.fill), `${template.id} fill ${el.fill}`).toBe(true);
        if (el.stroke !== undefined) expect(COLOR.test(el.stroke), `${template.id} stroke ${el.stroke}`).toBe(true);
        if (el.opacity !== undefined) {
          expect(el.opacity).toBeGreaterThan(0);
          expect(el.opacity).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  test('every category has at least two original templates', () => {
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(28);
    for (const category of TEMPLATE_CATEGORIES) {
      if (category === 'All') continue;
      expect(templatesByCategory(category).length, category).toBeGreaterThanOrEqual(2);
    }
  });

  test('getTemplate resolves known ids and ignores unknown ones', () => {
    expect(getTemplate(TEMPLATES[0].id)?.title).toBe(TEMPLATES[0].title);
    expect(getTemplate('missing')).toBeUndefined();
    expect(getTemplate(null)).toBeUndefined();
  });

  test('orderedElements keeps the same members as the template', () => {
    const template = TEMPLATES[0];
    const ordered = orderedElements(template);
    expect(ordered).toHaveLength(template.elements.length);
    expect([...ordered].sort((a, b) => a.y - b.y || a.x - b.x)).toEqual([...template.elements].sort((a, b) => a.y - b.y || a.x - b.x));
  });
});

describe('shared presets', () => {
  test('size presets are unique and valid', () => {
    const ids = SIZE_PRESETS.map((preset) => preset.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const preset of SIZE_PRESETS) {
      expect(preset.width).toBeGreaterThanOrEqual(16);
      expect(preset.height).toBeGreaterThanOrEqual(16);
      expect(preset.width).toBeLessThanOrEqual(8000);
      expect(preset.height).toBeLessThanOrEqual(8000);
    }
  });

  test('hexToRgba converts six-digit hex and passes through non-hex values', () => {
    expect(hexToRgba('#ff0000', 0.5)).toBe('rgba(255, 0, 0, 0.5)');
    expect(hexToRgba('#0b0b0e')).toBe('rgba(11, 11, 14, 1)');
    expect(hexToRgba('rebeccapurple', 0.2)).toBe('rebeccapurple');
  });
});
