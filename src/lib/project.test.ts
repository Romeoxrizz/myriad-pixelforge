import { describe, expect, test } from 'vitest';
import {
  createBlankProject,
  createProjectFromTemplateId,
  normalizeImportedProject,
  sanitizeFilename,
} from './project';
import { getTemplate, TEMPLATES } from './templates';

describe('sanitizeFilename', () => {
  test('keeps readable characters and trims spaces', () => {
    expect(sanitizeFilename('  Ember Poster  ')).toBe('Ember-Poster');
  });

  test('strips path separators and reserved characters', () => {
    expect(sanitizeFilename('a/b\\c:d*e?f"g<h>i|j')).toBe('a-b-c-d-e-f-g-h-i-j');
  });

  test('falls back to a safe name for empty or symbol-only input', () => {
    expect(sanitizeFilename('')).toBe('myriad-design');
    expect(sanitizeFilename('///')).toBe('myriad-design');
  });

  test('limits length so exports stay portable', () => {
    expect(sanitizeFilename('x'.repeat(200)).length).toBeLessThanOrEqual(64);
  });
});

describe('normalizeImportedProject', () => {
  test('rejects non-objects and tiny or oversized artboards', () => {
    expect(normalizeImportedProject(null)).toBeNull();
    expect(normalizeImportedProject('nope')).toBeNull();
    expect(normalizeImportedProject({ width: 4, height: 4 })).toBeNull();
    expect(normalizeImportedProject({ width: 99999, height: 100 })).toBeNull();
    expect(normalizeImportedProject({ width: 'wide', height: 100 })).toBeNull();
  });

  test('repairs a minimal payload into a valid project', () => {
    const result = normalizeImportedProject({ width: 800, height: 600 });
    expect(result).not.toBeNull();
    const { project, warnings } = result!;
    expect(project.version).toBe(1);
    expect(project.width).toBe(800);
    expect(project.height).toBe(600);
    expect(project.pages).toHaveLength(1);
    expect(project.activePageId).toBe(project.pages[0].id);
    expect(project.name).toBe('Imported design');
    expect(warnings.some((line) => /blank page/i.test(line))).toBe(true);
  });

  test('caps page count and records a warning', () => {
    const pages = Array.from({ length: 60 }, (_, index) => ({ id: `p${index}`, name: `Page ${index + 1}`, json: null }));
    const result = normalizeImportedProject({ width: 500, height: 500, pages, activePageId: 'p59' });
    expect(result).not.toBeNull();
    expect(result!.project.pages).toHaveLength(50);
    expect(result!.project.activePageId).toBe(result!.project.pages[0].id);
    expect(result!.warnings.some((line) => /50 pages/i.test(line))).toBe(true);
  });

  test('keeps a valid active page and drops unsafe uploads', () => {
    const result = normalizeImportedProject({
      width: 1080,
      height: 1080,
      name: '  Client deck  ',
      pages: [
        { id: 'one', name: 'Cover', json: null },
        { id: 'two', name: 'Details', json: null },
      ],
      activePageId: 'two',
      uploads: [
        { id: 'ok', name: 'photo.png', dataUrl: 'data:image/png;base64,AAAA', width: 10, height: 10, size: 3 },
        { id: 'bad', name: 'x.svg', dataUrl: 'javascript:alert(1)' },
        { id: 'bad2', dataUrl: 42 },
      ],
      brand: { name: 'Studio', colors: ['#111111', 7, '#222222', '#333333', '#444444', '#555555', '#666666', '#777777', '#888888', '#999999', '#aaaaaa', '#bbbbbb', '#cccccc', '#dddddd', '#eeeeee'], headingFont: 'Syne', bodyFont: 'Manrope' },
    });
    expect(result).not.toBeNull();
    const { project } = result!;
    expect(project.name).toBe('Client deck');
    expect(project.activePageId).toBe('two');
    expect(project.uploads).toHaveLength(1);
    expect(project.uploads[0].id).toBe('ok');
    expect(project.brand.colors).toHaveLength(12);
    expect(project.brand.colors.every((color) => typeof color === 'string')).toBe(true);
  });

  test('never reuses the imported project id', () => {
    const result = normalizeImportedProject({ id: 'prj_original', width: 400, height: 400 });
    expect(result!.project.id).not.toBe('prj_original');
    expect(result!.project.id).toMatch(/^prj_/);
  });
});

describe('project factories', () => {
  test('createBlankProject produces one page and normalised dimensions', () => {
    const project = createBlankProject({ name: '  My poster ', width: 1080.4, height: 1350.6 });
    expect(project.name).toBe('My poster');
    expect(project.width).toBe(1080);
    expect(project.height).toBe(1351);
    expect(project.pages).toHaveLength(1);
    expect(project.activePageId).toBe(project.pages[0].id);
    expect(project.uploads).toEqual([]);
    expect(project.createdAt).toBeLessThanOrEqual(project.updatedAt);
  });

  test('createProjectFromTemplateId copies template size and unknown ids return null', () => {
    const template = TEMPLATES[0];
    const project = createProjectFromTemplateId(template.id);
    expect(project).not.toBeNull();
    expect(project!.width).toBe(template.width);
    expect(project!.height).toBe(template.height);
    expect(project!.background).toBe(template.background);
    expect(createProjectFromTemplateId('does-not-exist')).toBeNull();
    expect(getTemplate('does-not-exist')).toBeUndefined();
  });
});
