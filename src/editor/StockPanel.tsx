import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ExternalLink, ImagePlus, LoaderCircle, Search, X } from 'lucide-react';
import type { EditorEngine } from './engine';
import {
  fetchStockImageDataUrl,
  fetchStockPhotos,
  licenseLabel,
  stockCreditLine,
  type StockFilter,
  type StockPhoto,
} from '../lib/stock';

const SUGGESTIONS = ['texture', 'sky', 'wildflowers', 'coffee', 'workspace', 'portrait', 'city lights', 'paper'];

const FILTERS: { id: StockFilter; label: string; hint: string }[] = [
  { id: 'open', label: 'Free to use', hint: 'Only photos that allow commercial use and edits (CC BY, CC BY-SA, CC0, public domain).' },
  { id: 'any', label: 'All licences', hint: 'Everything Openverse indexes, including non-commercial and no-derivatives photos. Check each licence before publishing.' },
];

function fileNameFor(photo: StockPhoto, dataUrl: string): string {
  const ext = /^data:image\/(png|webp|gif)/i.exec(dataUrl)?.[1]?.toLowerCase() ?? 'jpg';
  const base = stockCreditLine(photo).replace(/[^\w\s().—()-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 70);
  return `${base || 'Stock photo'}.${ext === 'jpeg' ? 'jpg' : ext}`;
}

/**
 * Search openly licensed photos on Openverse (public API, no key) and add them to the
 * project's uploads. With a collage frame selected, the photo fills that frame.
 */
export function StockPanel({ engine, onToast }: { engine: EditorEngine; onToast: (message: string, tone?: 'info' | 'error') => void }) {
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [filter, setFilter] = useState<StockFilter>('open');
  const [photos, setPhotos] = useState<StockPhoto[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [placingId, setPlacingId] = useState<string | null>(null);
  const requestRef = useRef<{ id: number; controller: AbortController | null }>({ id: 0, controller: null });
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestRef.current.controller?.abort();
    };
  }, []);

  const runSearch = useCallback(
    async (rawQuery: string, nextFilter: StockFilter, nextPage: number) => {
      const text = rawQuery.trim();
      if (!text) {
        setError('Type a word or two to search for photos.');
        return;
      }
      requestRef.current.controller?.abort();
      const controller = new AbortController();
      const id = requestRef.current.id + 1;
      requestRef.current = { id, controller };
      if (nextPage === 1) {
        setLoading(true);
        setError('');
      } else {
        setLoadingMore(true);
      }
      try {
        const result = await fetchStockPhotos(text, { page: nextPage, filter: nextFilter, signal: controller.signal });
        if (!mountedRef.current || requestRef.current.id !== id) return;
        setSubmitted(text);
        setPhotos((current) => (nextPage === 1 ? result.photos : [...current, ...result.photos.filter((item) => !current.some((seen) => seen.id === item.id))]));
        setTotal(result.total);
        setPage(result.page);
        setPageCount(result.pageCount);
        if (result.photos.length === 0) setError(`No photos matched “${text}”. Try a simpler word, like “sky” or “coffee”.`);
      } catch (caught) {
        if (controller.signal.aborted) return;
        if (!mountedRef.current || requestRef.current.id !== id) return;
        setError(caught instanceof Error ? caught.message : 'The search failed. Try again in a moment.');
        if (nextPage === 1) setPhotos([]);
      } finally {
        if (mountedRef.current && requestRef.current.id === id) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [],
  );

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void runSearch(query, filter, 1);
  };

  const pickFilter = (next: StockFilter) => {
    setFilter(next);
    if (submitted) void runSearch(submitted, next, 1);
  };

  const place = async (photo: StockPhoto) => {
    if (placingId) return;
    setPlacingId(photo.id);
    setError('');
    try {
      const dataUrl = await fetchStockImageDataUrl(photo);
      const blob = await (await fetch(dataUrl)).blob();
      const asset = await engine.registerUpload(new File([blob], fileNameFor(photo, dataUrl), { type: blob.type || 'image/jpeg' }));
      await engine.placeUpload(asset.id);
      onToast('Photo added to your uploads and placed on the canvas.');
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'That photo could not be added.';
      setError(message);
      onToast(message, 'error');
    } finally {
      if (mountedRef.current) setPlacingId(null);
    }
  };

  return (
    <section className="stock-panel" aria-label="Stock photos from Openverse">
      <h3 className="section-label">Stock photos</h3>
      <p className="micro-note">
        Search real photos from Openverse — a public index of openly licensed images. No account or key needed.
      </p>

      <form className="stock-search" onSubmit={onSubmit} role="search">
        <label className="stock-field">
          <Search size={15} aria-hidden="true" />
          <span className="sr-only">Search stock photos</span>
          <input
            type="search"
            value={query}
            placeholder="Try “summer picnic”"
            maxLength={80}
            enterKeyHint="search"
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Search stock photos"
          />
          {query && (
            <button type="button" className="stock-clear" aria-label="Clear search" onClick={() => setQuery('')}>
              <X size={13} />
            </button>
          )}
        </label>
        <button type="submit" className="btn btn-primary btn-sm" disabled={loading}>
          {loading ? <LoaderCircle size={14} className="spin" /> : <Search size={14} />} Search
        </button>
      </form>

      <div className="stock-suggest" aria-label="Search ideas">
        {SUGGESTIONS.map((word) => (
          <button
            key={word}
            type="button"
            onClick={() => {
              setQuery(word);
              void runSearch(word, filter, 1);
            }}
          >
            {word}
          </button>
        ))}
      </div>

      <div className="stock-filters" role="radiogroup" aria-label="Licence filter">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="radio"
            aria-checked={filter === item.id}
            className={filter === item.id ? 'active' : ''}
            title={item.hint}
            onClick={() => pickFilter(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && <div className="insp-note error stock-note" role="alert">{error}</div>}

      {loading && photos.length === 0 && (
        <div className="stock-loading" role="status">
          <LoaderCircle size={18} className="spin" /> Searching Openverse…
        </div>
      )}

      {photos.length > 0 && (
        <>
          <p className="stock-count" role="status">
            {photos.length} of {total} photo{total === 1 ? '' : 's'} for “{submitted}”
          </p>
          <div className="stock-grid">
            {photos.map((photo) => (
              <article key={photo.id} className="stock-card">
                <div className="stock-thumb">
                  <img src={photo.thumbnail} alt={photo.title} loading="lazy" decoding="async" referrerPolicy="no-referrer" draggable={false} />
                  <button
                    type="button"
                    className="stock-place"
                    onClick={() => void place(photo)}
                    disabled={placingId !== null}
                    aria-label={`Add ${photo.title} by ${photo.creator} to the canvas`}
                  >
                    {placingId === photo.id ? <LoaderCircle size={15} className="spin" /> : <ImagePlus size={15} />}
                    {placingId === photo.id ? 'Adding…' : 'Add'}
                  </button>
                </div>
                <div className="stock-meta">
                  <strong title={photo.title}>{photo.title}</strong>
                  <small>
                    {photo.creator}
                    {photo.width && photo.height ? ` · ${photo.width}×${photo.height}` : ''}
                  </small>
                  <span className="stock-credit">
                    {photo.licenseUrl ? (
                      <a href={photo.licenseUrl} target="_blank" rel="noopener noreferrer">
                        {licenseLabel(photo)}
                      </a>
                    ) : (
                      <span>{licenseLabel(photo)}</span>
                    )}
                    {photo.landingUrl && (
                      <a href={photo.landingUrl} target="_blank" rel="noopener noreferrer" aria-label={`Open the source page for ${photo.title}`}>
                        {photo.source || 'source'} <ExternalLink size={11} />
                      </a>
                    )}
                  </span>
                </div>
              </article>
            ))}
          </div>
          {page < pageCount && (
            <button
              type="button"
              className="btn btn-secondary btn-sm full stock-more"
              disabled={loadingMore}
              onClick={() => void runSearch(submitted, filter, page + 1)}
            >
              {loadingMore ? <LoaderCircle size={14} className="spin" /> : null}
              {loadingMore ? 'Loading more…' : 'Load more photos'}
            </button>
          )}
        </>
      )}

      <div className="callout-card">
        <strong>Credit is saved with the photo</strong>
        <p>
          Each photo is downloaded into this project as an upload, and its title, creator and licence are kept in the file name (for example
          “Cup of coffee — Etenil (CC BY-SA 2.0)”). Always check the licence link before publishing. Openverse is run by WordPress; searches
          are rate limited for anonymous use.
        </p>
      </div>
    </section>
  );
}
