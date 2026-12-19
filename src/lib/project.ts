import { DEFAULT_BRAND, MAX_HISTORY } from './presets';
import { loadBrand } from './storage';
import { getTemplate, type TemplateDef } from './templates';
import { PROJECT_VERSION, type BrandKit, type MyriadProject, type PageData } from '../editor/types';

export function uid(prefix = 'obj'): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${random}`;
}

export function createBlankProject(options: {
  name?: string;
  width?: number;
  height?: number;
  background?: string;
  brand?: BrandKit;
  id?: string;
} = {}): MyriadProject {
  const now = Date.now();
  const pageId = uid('page');
  return {
    version: PROJECT_VERSION,
    id: options.id ?? uid('prj'),
    name: options.name?.trim() || 'Untitled design',
    width: Math.round(options.width ?? 1080),
    height: Math.round(options.height ?? 1080),
    background: options.background ?? '#f4efe5',
    activePageId: pageId,
    pages: [{ id: pageId, name: 'Page 1', json: null }],
    uploads: [],
    brand: options.brand ?? loadBrand(),
    createdAt: now,
    updatedAt: now,
  };
}

export function createProjectFromTemplate(template: TemplateDef, brand?: BrandKit): MyriadProject {
  return createBlankProject({
    name: template.title,
    width: template.width,
    height: template.height,
    background: template.background,
    brand,
  });
}

export function createProjectFromTemplateId(id: string, brand?: BrandKit): MyriadProject | null {
  const template = getTemplate(id);
  return template ? createProjectFromTemplate(template, brand) : null;
}

export function cloneBrand(brand: BrandKit): BrandKit {
  return { ...brand, colors: [...brand.colors] };
}

export interface NormalizedProject {
  project: MyriadProject;
  warnings: string[];
}

/** Validate and repair an untrusted project JSON payload before it reaches Fabric. */
export function normalizeImportedProject(raw: unknown): NormalizedProject | null {
  const warnings: string[] = [];
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  const width = Number(data.width);
  const height = Number(data.height);
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 16 || height < 16) return null;
  if (width > 12000 || height > 12000) return null;

  const rawPages = Array.isArray(data.pages) ? data.pages : [];
  const pages: PageData[] = [];
  for (const [index, entry] of rawPages.entries()) {
    if (!entry || typeof entry !== 'object') continue;
    const page = entry as Record<string, unknown>;
    pages.push({
      id: typeof page.id === 'string' && page.id ? page.id : uid('page'),
      name: typeof page.name === 'string' && page.name ? page.name.slice(0, 80) : `Page ${index + 1}`,
      json: page.json && typeof page.json === 'object' ? (page.json as Record<string, unknown>) : null,
    });
  }
  if (pages.length === 0) {
    pages.push({ id: uid('page'), name: 'Page 1', json: null });
    warnings.push('No pages were found in the file, so a blank page was added.');
  }
  if (pages.length > 50) {
    pages.splice(50);
    warnings.push('Only the first 50 pages of the imported file were kept.');
  }

  const rawBrand = (data.brand ?? {}) as Partial<BrandKit>;
  const brand: BrandKit = {
    name: typeof rawBrand.name === 'string' ? rawBrand.name.slice(0, 80) : DEFAULT_BRAND.name,
    colors: Array.isArray(rawBrand.colors)
      ? rawBrand.colors.filter((color): color is string => typeof color === 'string').slice(0, 12)
      : [...DEFAULT_BRAND.colors],
    headingFont: typeof rawBrand.headingFont === 'string' ? rawBrand.headingFont : DEFAULT_BRAND.headingFont,
    bodyFont: typeof rawBrand.bodyFont === 'string' ? rawBrand.bodyFont : DEFAULT_BRAND.bodyFont,
  };

  const uploads = Array.isArray(data.uploads)
    ? data.uploads
        .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
        .filter((item) => typeof item.id === 'string' && typeof item.dataUrl === 'string' && item.dataUrl.startsWith('data:image/'))
        .slice(0, 100)
        .map((item) => ({
          id: item.id as string,
          name: typeof item.name === 'string' ? item.name : 'Image',
          dataUrl: item.dataUrl as string,
          width: Number(item.width) || 0,
          height: Number(item.height) || 0,
          size: Number(item.size) || 0,
          createdAt: Number(item.createdAt) || Date.now(),
        }))
    : [];

  const rawActive = typeof data.activePageId === 'string' ? data.activePageId : '';
  const now = Date.now();
  const project: MyriadProject = {
    version: PROJECT_VERSION,
    id: uid('prj'),
    name: typeof data.name === 'string' && data.name.trim() ? data.name.trim().slice(0, 120) : 'Imported design',
    width: Math.round(width),
    height: Math.round(height),
    background: typeof data.background === 'string' && data.background ? data.background : '#f4efe5',
    activePageId: pages.some((page) => page.id === rawActive) ? rawActive : pages[0].id,
    pages,
    uploads,
    brand,
    createdAt: Number(data.createdAt) || now,
    updatedAt: now,
  };
  if (data.version !== PROJECT_VERSION) {
    warnings.push('The project was saved by a different schema version; it was upgraded on import.');
  }
  return { project, warnings };
}

export function sanitizeFilename(name: string): string {
  return (name.trim() || 'myriad-design').replace(/[^\w.-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'myriad-design';
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatRelativeDate(timestamp: number): string {
  const delta = Date.now() - timestamp;
  if (delta < 60_000) return 'Just now';
  if (delta < 3_600_000) return `${Math.floor(delta / 60_000)} min ago`;
  if (delta < 86_400_000) return `${Math.floor(delta / 3_600_000)} hr ago`;
  return new Date(timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

/** Trigger a browser download for a Blob (GIF, SVG assets, audio…) and release the object URL shortly after. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  downloadDataUrl(url, filename);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadText(text: string, filename: string, mime = 'application/json'): void {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  downloadDataUrl(url, filename);
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the file'));
    reader.readAsDataURL(file);
  });
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The image could not be decoded'));
    image.src = src;
  });
}

export { MAX_HISTORY };
