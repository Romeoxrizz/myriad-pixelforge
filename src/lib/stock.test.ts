import { describe, expect, it } from 'vitest';
import { buildStockUrl, licenseLabel, parseStockResponse, sanitizeStockPhoto, stockCreditLine } from './stock';

describe('openverse stock helpers', () => {
  it('builds an https search url only for non-empty queries', () => {
    expect(buildStockUrl('   ')).toBeNull();
    const url = new URL(buildStockUrl('coffee shop') as string);
    expect(url.origin).toBe('https://api.openverse.org');
    expect(url.pathname).toBe('/v1/images/');
    expect(url.searchParams.get('q')).toBe('coffee shop');
    expect(url.searchParams.get('mature')).toBe('false');
    expect(url.searchParams.get('license_type')).toBe('commercial,modification');
    expect(url.searchParams.get('page')).toBe('1');
  });

  it('clamps page, page size and drops the licence filter for "any"', () => {
    const url = new URL(buildStockUrl('sky', { page: -4, pageSize: 500, filter: 'any' }) as string);
    expect(url.searchParams.get('page')).toBe('1');
    expect(url.searchParams.get('page_size')).toBe('20');
    expect(url.searchParams.has('license_type')).toBe(false);
    const capped = new URL(buildStockUrl('sky', { page: 2.9, pageSize: 12 }) as string);
    expect(capped.searchParams.get('page')).toBe('2');
    expect(capped.searchParams.get('page_size')).toBe('12');
  });

  it('drops records with missing or non-http urls', () => {
    expect(sanitizeStockPhoto(null)).toBeNull();
    expect(sanitizeStockPhoto({ id: 'x', thumbnail: 'javascript:alert(1)' })).toBeNull();
    expect(sanitizeStockPhoto({ id: 'x', thumbnail: '/relative.jpg' })).toBeNull();
    expect(sanitizeStockPhoto({ thumbnail: 'https://api.openverse.org/t.jpg' })).toBeNull();
  });

  it('sanitizes a valid record and falls back for missing fields', () => {
    const photo = sanitizeStockPhoto({
      id: 'abc-123',
      title: '  Cup   of coffee  ',
      url: 'https://live.staticflickr.com/1.jpg',
      thumbnail: 'https://api.openverse.org/v1/images/abc-123/thumb/',
      creator: 'Etenil',
      creator_url: 'https://www.flickr.com/photos/etenil',
      foreign_landing_url: 'https://www.flickr.com/photos/etenil/1',
      license: 'BY-SA',
      license_version: '2.0',
      license_url: 'https://creativecommons.org/licenses/by-sa/2.0/',
      source: 'flickr',
      width: 1024,
      height: '768',
    });
    expect(photo).not.toBeNull();
    expect(photo?.title).toBe('Cup of coffee');
    expect(photo?.license).toBe('by-sa');
    expect(photo?.height).toBe(768);
    const bare = sanitizeStockPhoto({ id: 'x', thumbnail: 'https://api.openverse.org/t.jpg', url: 'ftp://nope' });
    expect(bare?.creator).toBe('Unknown creator');
    expect(bare?.title).toBe('Untitled photo');
    expect(bare?.url).toBe('https://api.openverse.org/t.jpg');
  });

  it('parses responses defensively', () => {
    expect(parseStockResponse(null)).toEqual({ photos: [], total: 0, page: 1, pageCount: 1 });
    const parsed = parseStockResponse({
      result_count: 240,
      page_count: 14,
      page: 2,
      results: [
        { id: 'a', thumbnail: 'https://api.openverse.org/a.jpg', license: 'cc0' },
        { id: 'b', thumbnail: 'bad' },
        'nonsense',
      ],
    });
    expect(parsed.photos).toHaveLength(1);
    expect(parsed.total).toBe(240);
    expect(parsed.page).toBe(2);
    expect(parsed.pageCount).toBe(14);
  });

  it('labels licences and builds a credit line', () => {
    expect(licenseLabel({ license: 'by-sa', licenseVersion: '2.0' })).toBe('CC BY-SA 2.0');
    expect(licenseLabel({ license: 'by', licenseVersion: '4.0' })).toBe('CC BY 4.0');
    expect(licenseLabel({ license: 'cc0', licenseVersion: '1.0' })).toBe('CC0');
    expect(licenseLabel({ license: 'pdm', licenseVersion: '1.0' })).toBe('Public domain');
    expect(stockCreditLine({ title: 'Cup of coffee', creator: 'Etenil', license: 'by-sa', licenseVersion: '2.0' })).toBe('Cup of coffee — Etenil (CC BY-SA 2.0)');
  });
});
