import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Check, Crop, LoaderCircle, RotateCcw, X } from 'lucide-react';
import type { EditorEngine } from './engine';

interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

type Handle = 'move' | 'nw' | 'ne' | 'sw' | 'se' | 'n' | 's' | 'e' | 'w';

interface DragState {
  handle: Handle;
  startX: number;
  startY: number;
  rect: CropRect;
  bounds: { width: number; height: number };
}

const MIN = 0.04;
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

const ASPECTS: { id: string; label: string; ratio: number | null }[] = [
  { id: 'free', label: 'Free', ratio: null },
  { id: 'original', label: 'Original', ratio: 0 },
  { id: 'square', label: '1:1', ratio: 1 },
  { id: 'portrait', label: '4:5', ratio: 4 / 5 },
  { id: 'wide', label: '16:9', ratio: 16 / 9 },
];

function resizeRect(rect: CropRect, handle: Handle, dx: number, dy: number): CropRect {
  let { x, y, w, h } = rect;
  if (handle === 'move') {
    x = clamp01(Math.min(1 - w, Math.max(0, x + dx)));
    y = clamp01(Math.min(1 - h, Math.max(0, y + dy)));
    return { x, y, w, h };
  }
  if (handle.includes('w')) {
    const nx = Math.min(x + w - MIN, Math.max(0, x + dx));
    w += x - nx;
    x = nx;
  }
  if (handle.includes('e')) {
    w = Math.min(1 - x, Math.max(MIN, w + dx));
  }
  if (handle.includes('n')) {
    const ny = Math.min(y + h - MIN, Math.max(0, y + dy));
    h += y - ny;
    y = ny;
  }
  if (handle.includes('s')) {
    h = Math.min(1 - y, Math.max(MIN, h + dy));
  }
  return { x, y, w, h };
}

export function CropDialog({ engine, activeId, imageName, onClose, onDone }: {
  engine: EditorEngine;
  activeId: string;
  imageName: string;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const [src, setSrc] = useState<string | null>(null);
  const [natural, setNatural] = useState({ w: 1, h: 1 });
  const [rect, setRect] = useState<CropRect>({ x: 0.08, y: 0.08, w: 0.84, h: 0.84 });
  const [aspect, setAspect] = useState('free');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);

  useEffect(() => {
    setSrc(engine.getSelectedImageDataUrl());
    setError('');
    setRect({ x: 0.08, y: 0.08, w: 0.84, h: 0.84 });
    setAspect('free');
  }, [engine, activeId]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const applyAspect = (id: string) => {
    setAspect(id);
    const def = ASPECTS.find((item) => item.id === id);
    if (!def) return;
    const ratio = def.ratio === 0 ? natural.w / natural.h : def.ratio;
    if (!ratio) return;
    // ratio is in image pixels; convert to width/height fractions of the source
    const fracRatio = ratio * (natural.h / natural.w);
    let w = 0.88;
    let h = w / fracRatio;
    if (h > 0.88) {
      h = 0.88;
      w = h * fracRatio;
    }
    setRect({ x: (1 - w) / 2, y: (1 - h) / 2, w, h });
  };

  const beginDrag = (handle: Handle) => (event: ReactPointerEvent) => {
    event.preventDefault();
    event.stopPropagation();
    const bounds = stageRef.current?.getBoundingClientRect();
    if (!bounds || bounds.width === 0 || bounds.height === 0) return;
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
    dragRef.current = { handle, startX: event.clientX, startY: event.clientY, rect, bounds: { width: bounds.width, height: bounds.height } };
  };

  const onPointerMove = useCallback((event: ReactPointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = (event.clientX - drag.startX) / drag.bounds.width;
    const dy = (event.clientY - drag.startY) / drag.bounds.height;
    setRect(resizeRect(drag.rect, drag.handle, dx, dy));
  }, []);

  const endDrag = useCallback((event: ReactPointerEvent) => {
    if (dragRef.current) {
      dragRef.current = null;
      (event.currentTarget as HTMLElement).releasePointerCapture?.(event.pointerId);
    }
  }, []);

  const apply = async () => {
    if (busy) return;
    if (rect.x <= 0.001 && rect.y <= 0.001 && rect.w >= 0.999 && rect.h >= 0.999) {
      onClose();
      return;
    }
    setBusy(true);
    setError('');
    try {
      await engine.cropImageFrac({ x: rect.x, y: rect.y, width: rect.w, height: rect.h });
      onDone('Image cropped. Undo restores the full image at any time.');
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The image could not be cropped.');
    } finally {
      setBusy(false);
    }
  };

  const outW = Math.max(1, Math.round(natural.w * rect.w));
  const outH = Math.max(1, Math.round(natural.h * rect.h));
  const handles: Handle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal crop-modal" role="dialog" aria-modal="true" aria-labelledby="crop-title">
        <div className="modal-head">
          <div>
            <h2 id="crop-title">Crop image</h2>
            <p>Drag the frame to keep the part you want. The full image stays in your uploads and undo restores it.</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close crop dialog">
            <X size={17} />
          </button>
        </div>

        <div className="crop-stage" ref={stageRef}>
          {src ? (
            <img
              src={src}
              alt={`${imageName} preview`}
              draggable={false}
              onLoad={(event) => {
                const img = event.currentTarget;
                setNatural({ w: img.naturalWidth || 1, h: img.naturalHeight || 1 });
              }}
            />
          ) : (
            <span className="crop-empty">No image pixels available for this layer.</span>
          )}
          {src && (
            <>
              <div className="crop-shade" aria-hidden="true" />
              <div
                className="crop-box"
                style={{ left: `${rect.x * 100}%`, top: `${rect.y * 100}%`, width: `${rect.w * 100}%`, height: `${rect.h * 100}%` }}
                onPointerDown={beginDrag('move')}
                onPointerMove={onPointerMove}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                role="group"
                aria-label="Crop area. Drag to move the crop frame."
              >
                <span className="crop-thirds" aria-hidden="true" />
                {handles.map((handle) => (
                  <button
                    key={handle}
                    type="button"
                    tabIndex={-1}
                    className={`crop-handle crop-${handle}`}
                    aria-label={`Resize crop from ${handle}`}
                    onPointerDown={beginDrag(handle)}
                    onPointerMove={onPointerMove}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        <div className="crop-controls">
          <div className="crop-aspects" role="radiogroup" aria-label="Crop aspect ratio">
            {ASPECTS.map((item) => (
              <button key={item.id} type="button" role="radio" aria-checked={aspect === item.id} className={aspect === item.id ? 'active' : ''} onClick={() => applyAspect(item.id)}>
                {item.label}
              </button>
            ))}
          </div>
          <span className="crop-readout">
            Keeping <strong>{Math.round(rect.w * 100)}% × {Math.round(rect.h * 100)}%</strong> · {outW} × {outH} px
          </span>
        </div>

        {error && <div className="insp-note error" role="alert">{error}</div>}

        <div className="crop-actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setAspect('free'); setRect({ x: 0, y: 0, w: 1, h: 1 }); }}>
            <RotateCcw size={14} /> Full image
          </button>
          <span className="seg-gap" />
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => void apply()} disabled={busy || !src}>
            {busy ? <LoaderCircle size={15} className="spin" /> : <Crop size={15} />}
            {busy ? 'Cropping…' : 'Apply crop'} <Check size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
