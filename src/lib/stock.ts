/**
 * Openverse stock photo search (https://api.openverse.org).
 *
 * Openverse is a public, key-free index of openly licensed images run by WordPress.
 * Anonymous requests are allowed but rate limited, so searches only run when the
 * person presses Search. Every result keeps its licence, creator and source page
 * so credit can be shown and saved with the upload.
 */

export const OPENVERSE_ENDPOINT = 'https://api.openverse.org/v1/images/';
export const STOCK_PAGE_SIZE = 18;
const MAX_IMAGE_BYTES = 12 * 1024 * 1024;

export type StockFilter = 'open' | 'commercial' | 'any';

export interface StockPhoto {
  id: string;
  title: string;
  /** Full-size image on the provider's server. */
  url: string;
  /** Preview served by Openverse with permissive CORS; always safe to fetch. */
  thumbnail: string;
  width: number;
  height: number;
  /** Short licence code such as `by`, `by-sa`, `cc0` or `pdm`. */
  license: string;
  licenseVersion: string;
  licenseUrl: string;
  creator: string;
  creatorUrl: string;
  landingUrl: string;
  source: string;
  /** Ready-made credit line supplied by Openverse. */
  attribution: string;
}

export interface StockSearchResult {
  photos: StockPhoto[];
  total: number;
  page: number;
  pageCount: number;
}

function cleanText(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, max);
}

function cleanUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  return /^https?:\/\/[^\s"'<>]+$/i.test(trimmed) ? trimmed : '';
}

function cleanNumber(value: unknown): number {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? Math.min(num, 100000) : 0;
}

function licenceFilter(filter: StockFilter): string {
  if (filter === 'commercial') return 'commercial,modification';
  if (filter === 'open') return 'commercial,modification';
  return '';
}

/** Build the Openverse image search URL. Only https is used and empty queries return null. */
export function buildStockUrl(query: string, options: { page?: number; pageSize?: number; filter?: StockFilter } = {}): string | null {
  const q = cleanText(query, 80);
  if (!q) return null;
  const params = new URLSearchParams();
  params.set('q', q);
  params.set('page', String(Math.max(1, Math.floor(options.page ?? 1))));
  params.set('page_size', String(Math.min(20, Math.max(1, Math.floor(options.pageSize ?? STOCK_PAGE_SIZE)))));
  params.set('mature', 'false');
  const licence = licenceFilter(options.filter ?? 'open');
  if (licence) params.set('license_type', licence);
  return `${OPENVERSE_ENDPOINT}?${params.toString()}`;
}

/** Turn one raw Openverse record into a StockPhoto, or null when it is unusable or unsafe. */
export function sanitizeStockPhoto(raw: unknown): StockPhoto | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  const thumb = cleanUrl(record.thumbnail);
  const url = cleanUrl(record.url);
  if (!thumb) return null;
  const id = cleanText(record.id, 80);
  if (!id) return null;
  const creator = cleanText(record.creator, 80) || 'Unknown creator';
  const title = cleanText(record.title, 90) || 'Untitled photo';
  const license = cleanText(record.license, 20).toLowerCase() || 'unknown';
  return {
    id,
    title,
    url: url || thumb,
    thumbnail: thumb,
    width: cleanNumber(record.width),
    height: cleanNumber(record.height),
    license,
    licenseVersion: cleanText(record.license_version, 12),
    licenseUrl: cleanUrl(record.license_url),
    creator,
    creatorUrl: cleanUrl(record.creator_url),
    landingUrl: cleanUrl(record.foreign_landing_url),
    source: cleanText(record.source, 40),
    attribution: cleanText(record.attribution, 300),
  };
}

/** Parse an Openverse search response defensively. */
export function parseStockResponse(json: unknown): StockSearchResult {
  const record = json && typeof json === 'object' ? (json as Record<string, unknown>) : {};
  const list = Array.isArray(record.results) ? record.results : [];
  const photos: StockPhoto[] = [];
  for (const item of list) {
    const photo = sanitizeStockPhoto(item);
    if (photo) photos.push(photo);
  }
  const total = cleanNumber(record.result_count);
  const pageCount = cleanNumber(record.page_count);
  const page = cleanNumber(record.page);
  return {
    photos,
    total: Math.max(total, photos.length),
    page: page || 1,
    pageCount: pageCount || 1,
  };
}

/** Human licence label such as `CC BY-SA 2.0`, `CC0` or `Public domain`. */
export function licenseLabel(photo: Pick<StockPhoto, 'license' | 'licenseVersion'>): string {
  const code = photo.license.toLowerCase();
  if (code === 'cc0') return 'CC0';
  if (code === 'pdm') return 'Public domain';
  const upper = code.toUpperCase().replace(/-/g, '-');
  if (upper === 'BY' || upper === 'BY-SA' || upper === 'BY-ND' || upper === 'BY-NC') {
    return `CC ${upper}${photo.licenseVersion ? ` ${photo.licenseVersion}` : ''}`;
  }
  return code ? `Licence: ${code}` : 'Licence unknown';
}

/** Credit line saved into the upload name so attribution travels with the photo. */
export function stockCreditLine(photo: Pick<StockPhoto, 'title' | 'creator' | 'license' | 'licenseVersion'>): string {
  return `${photo.title} — ${photo.creator} (${licenseLabel(photo)})`;
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('The photo could not be read.'));
    reader.readAsDataURL(blob);
  });
}

async function fetchImageAsDataUrl(url: string, signal?: AbortSignal): Promise<string | null> {
  try {
    const response = await fetch(url, { signal, mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!response.ok) return null;
    const blob = await response.blob();
    if (!/^image\//i.test(blob.type || '')) return null;
    if (blob.size > MAX_IMAGE_BYTES) return null;
    if (blob.size < 64) return null;
    return await blobToDataUrl(blob);
  } catch (error) {
    if (signal?.aborted) throw error;
    return null;
  }
}

/** Search Openverse. Throws a friendly Error on network failure or rate limiting. */
export async function fetchStockPhotos(
  query: string,
  options: { page?: number; pageSize?: number; filter?: StockFilter; signal?: AbortSignal } = {},
): Promise<StockSearchResult> {
  const url = buildStockUrl(query, options);
  if (!url) throw new Error('Type a word or two to search for photos.');
  let response: Response;
  try {
    response = await fetch(url, { signal: options.signal, headers: { Accept: 'application/json' }, credentials: 'omit' });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new Error('Could not reach Openverse. Check your connection and try again.');
  }
  if (response.status === 429) throw new Error('Openverse is rate limiting anonymous searches right now. Wait a minute, then search again.');
  if (!response.ok) throw new Error(`Openverse search failed (HTTP ${response.status}). Try again in a moment.`);
  return parseStockResponse(await response.json());
}

/**
 * Download a photo as a data URL so it can live in the project offline.
 * Tries the full-size image first and falls back to the CORS-safe Openverse preview.
 */
export async function fetchStockImageDataUrl(photo: Pick<StockPhoto, 'url' | 'thumbnail'>, signal?: AbortSignal): Promise<string> {
  const full = photo.url && photo.url !== photo.thumbnail ? await fetchImageAsDataUrl(photo.url, signal) : null;
  if (full) return full;
  const preview = await fetchImageAsDataUrl(photo.thumbnail, signal);
  if (preview) return preview;
  throw new Error('That photo could not be downloaded. It may have been removed at the source — try another result.');
}
