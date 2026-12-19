import { DEFAULT_BRAND } from './presets';
import type { BrandKit, MyriadProject, ProjectSummary } from '../editor/types';

const DB_NAME = 'myriad-pixelforge';
const DB_VERSION = 1;
const STORE = 'projects';
const BRAND_KEY = 'myriad-pixelforge:brand';
const FALLBACK_KEY = 'myriad-pixelforge:projects';
const LS = typeof localStorage !== 'undefined' ? localStorage : null;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open project database'));
    request.onblocked = () => reject(new Error('Project database is blocked by another tab'));
  });
}

function readFallback(): Record<string, MyriadProject> {
  if (!LS) return {};
  try {
    return JSON.parse(LS.getItem(FALLBACK_KEY) ?? '{}') as Record<string, MyriadProject>;
  } catch {
    return {};
  }
}

function writeFallback(projects: Record<string, MyriadProject>): void {
  LS?.setItem(FALLBACK_KEY, JSON.stringify(projects));
}

async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = run(tx.objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('Project database request failed'));
      tx.onabort = () => reject(tx.error ?? new Error('Project database transaction aborted'));
    });
  } finally {
    db.close();
  }
}

export function buildSummary(project: MyriadProject): ProjectSummary {
  const firstPage = project.pages[0]?.json as { objects?: { fill?: unknown }[] } | null | undefined;
  const bg = firstPage?.objects?.find((o) => typeof o.fill === 'string' && o.fill.startsWith('#'));
  return {
    id: project.id,
    name: project.name,
    width: project.width,
    height: project.height,
    updatedAt: project.updatedAt,
    createdAt: project.createdAt,
    pageCount: project.pages.length,
    accent: typeof bg?.fill === 'string' ? bg.fill : '#ff6a3d',
    hasUploads: project.uploads.length > 0,
  };
}

export async function putProject(project: MyriadProject): Promise<void> {
  try {
    await withStore('readwrite', (store) => store.put(project));
  } catch (error) {
    console.warn('[Myriad] IndexedDB unavailable, using localStorage fallback.', error);
    const projects = readFallback();
    projects[project.id] = project;
    writeFallback(projects);
  }
}

export async function getProject(id: string): Promise<MyriadProject | null> {
  try {
    const project = await withStore<MyriadProject | undefined>('readonly', (store) => store.get(id));
    if (project) return project;
  } catch (error) {
    console.warn('[Myriad] IndexedDB read failed, trying localStorage fallback.', error);
  }
  return readFallback()[id] ?? null;
}

export async function listProjects(): Promise<ProjectSummary[]> {
  let projects: MyriadProject[] = [];
  try {
    projects = await withStore<MyriadProject[]>('readonly', (store) => store.getAll());
  } catch (error) {
    console.warn('[Myriad] IndexedDB list failed, using localStorage fallback.', error);
    projects = Object.values(readFallback());
  }
  return projects.map(buildSummary).sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function deleteProject(id: string): Promise<void> {
  try {
    await withStore('readwrite', (store) => store.delete(id));
  } catch (error) {
    console.warn('[Myriad] IndexedDB delete failed, using localStorage fallback.', error);
  }
  const projects = readFallback();
  delete projects[id];
  writeFallback(projects);
}

export function loadBrand(): BrandKit {
  if (!LS) return { ...DEFAULT_BRAND, colors: [...DEFAULT_BRAND.colors] };
  try {
    const parsed = JSON.parse(LS.getItem(BRAND_KEY) ?? 'null') as Partial<BrandKit> | null;
    if (parsed && Array.isArray(parsed.colors)) {
      return {
        name: typeof parsed.name === 'string' ? parsed.name : DEFAULT_BRAND.name,
        colors: parsed.colors.filter((c): c is string => typeof c === 'string').slice(0, 12),
        headingFont: typeof parsed.headingFont === 'string' ? parsed.headingFont : DEFAULT_BRAND.headingFont,
        bodyFont: typeof parsed.bodyFont === 'string' ? parsed.bodyFont : DEFAULT_BRAND.bodyFont,
      };
    }
  } catch {
    // Corrupt brand data falls back to defaults.
  }
  return { ...DEFAULT_BRAND, colors: [...DEFAULT_BRAND.colors] };
}

export function persistBrand(brand: BrandKit): void {
  LS?.setItem(BRAND_KEY, JSON.stringify(brand));
}
