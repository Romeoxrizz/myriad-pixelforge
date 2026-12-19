import {
  Canvas,
  Ellipse,
  FabricImage,
  FabricObject,
  Gradient,
  Line,
  Pattern,
  PencilBrush,
  Point,
  Polygon,
  Rect,
  Shadow,
  Textbox,
  Triangle,
  filters,
  util,
} from 'fabric';
import { jsPDF } from 'jspdf';
import {
  ARTBOARD_ID,
  DEFAULT_IMAGE_LAB,
  PROJECT_VERSION,
  type BrandKit,
  type EditorSnapshot,
  type Guide,
  type ImageLab,
  type LayerInfo,
  type MyriadProject,
  type PageData,
  type SaveState,
  type SelectedProps,
  type ShadowProps,
  type TextProps,
  type Tool,
  type UploadAsset,
} from './types';
import { BLEND_MODES, FONT_OPTIONS, MAX_HISTORY } from '../lib/presets';
import { findCollageLayout } from '../lib/layouts';
import { autoEnhancePixels, clampLab, removeBackgroundPixels, type RGBAImage } from '../lib/image-ops';
import { GIF_MAX_DELAY, GIF_MAX_EDGE, GIF_MIN_DELAY, encodeGif, type GifFrame } from '../lib/gif';
import type { TemplateDef, TemplateElement } from '../lib/templates';
import {
  cloneBrand,
  downloadBlob,
  downloadDataUrl,
  downloadText,
  loadImageElement,
  normalizeImportedProject,
  sanitizeFilename,
  uid,
} from '../lib/project';
import { persistBrand, putProject } from '../lib/storage';

type ExtraObject = FabricObject & {
  id?: string;
  name?: string;
  kind?: string;
  locked?: boolean;
  lab?: ImageLab;
  /** True on collage placeholders: placing an image while one is selected fills it. */
  frame?: boolean;
};

type Matrix6 = [number, number, number, number, number, number];

const EXTRA_PROPS = ['id', 'name', 'kind', 'locked', 'lab', 'frame'];
const MIN_ZOOM = 0.04;
const MAX_ZOOM = 8;
const MAX_IMAGE_BYTES = 12 * 1024 * 1024;

export interface EngineCallbacks {
  onSnapshot: (snapshot: EditorSnapshot) => void;
  onProjectsChanged?: () => void;
  onToast?: (message: string, tone?: 'info' | 'error') => void;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function safeNumber(value: unknown, fallback = 0): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function safeColor(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(trimmed)) return trimmed;
  if (/^(rgb|rgba|hsl|hsla)\([\d\s.,%+-]+\)$/.test(trimmed)) return trimmed;
  if (trimmed === 'transparent') return trimmed;
  return fallback;
}

interface GradientSpec {
  angle: number;
  stops: { offset: number; color: string }[];
}

export function parseLinearGradient(value: string): GradientSpec | null {
  const match = /^linear-gradient\(([-\d.]+)deg,(.*)\)$/i.exec(value.trim());
  if (!match) return null;
  const angle = safeNumber(match[1], 180);
  const stops: { offset: number; color: string }[] = [];
  for (const part of match[2].split(',')) {
    const stop = /^\s*(#[0-9a-fA-F]{3,8})\s+([\d.]+)%\s*$/.exec(part);
    if (stop) {
      stops.push({ offset: clamp(Number(stop[2]) / 100, 0, 1), color: stop[1] });
    }
  }
  if (stops.length < 2) return null;
  return { angle, stops };
}

function oldW(obj: ExtraObject): number {
  const w = Number(obj.width);
  return Number.isFinite(w) && w > 0 ? w : 1;
}

function oldH(obj: ExtraObject): number {
  const h = Number(obj.height);
  return Number.isFinite(h) && h > 0 ? h : 1;
}

export type ShapeKind = 'rect' | 'ellipse' | 'line' | 'pill' | 'triangle' | 'diamond' | 'star' | 'burst' | 'arrow';

const SHAPE_NAMES: Record<ShapeKind, string> = {
  rect: 'Rectangle',
  ellipse: 'Ellipse',
  line: 'Line',
  pill: 'Pill',
  triangle: 'Triangle',
  diamond: 'Diamond',
  star: 'Star',
  burst: 'Burst',
  arrow: 'Arrow',
};

/** Vertices for the polygon shapes, laid out from (0,0) to (w,h). */
export function shapePolygonPoints(kind: 'diamond' | 'star' | 'burst' | 'arrow', w: number, h: number): Point[] {
  const pts: [number, number][] = [];
  if (kind === 'diamond') {
    pts.push([w / 2, 0], [w, h / 2], [w / 2, h], [0, h / 2]);
  } else if (kind === 'arrow') {
    const outline: [number, number][] = [
      [0, 0.3],
      [0.62, 0.3],
      [0.62, 0],
      [1, 0.5],
      [0.62, 1],
      [0.62, 0.7],
      [0, 0.7],
    ];
    for (const [px, py] of outline) pts.push([px * w, py * h]);
  } else {
    const spikes = kind === 'burst' ? 12 : 5;
    const inner = kind === 'burst' ? 0.4 : 0.21;
    const total = spikes * 2;
    for (let i = 0; i < total; i += 1) {
      const angle = -Math.PI / 2 + (i * Math.PI) / spikes;
      const r = i % 2 === 0 ? 0.5 : inner;
      pts.push([w / 2 + Math.cos(angle) * r * w, h / 2 + Math.sin(angle) * r * h]);
    }
  }
  return pts.map(([x, y]) => new Point(x, y));
}

/** Kinds of repeating background tile the engine can draw. */
export type PatternKind = 'dots' | 'grid' | 'stripes' | 'checks' | 'rings' | 'confetti';
export const PATTERN_KINDS: PatternKind[] = ['dots', 'grid', 'stripes', 'checks', 'rings', 'confetti'];

const PATTERN_CONFETTI: [number, number, number, string][] = [
  [12, 14, 3.6, 'rgba(255, 106, 61, 0.55)'],
  [46, 22, 2.8, 'rgba(77, 124, 255, 0.55)'],
  [30, 48, 3.2, 'rgba(11, 11, 14, 0.38)'],
  [60, 58, 2.4, 'rgba(215, 255, 79, 0.85)'],
  [8, 62, 2.2, 'rgba(77, 124, 255, 0.45)'],
  [68, 8, 3, 'rgba(255, 106, 61, 0.45)'],
];

/** Draw one seamless tile of the requested pattern. Returns null outside a browser. */
export function drawPatternTile(kind: PatternKind): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const paper = '#f4efe5';
  const setup = (size: number) => {
    canvas.width = size;
    canvas.height = size;
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, size, size);
  };
  if (kind === 'dots') {
    setup(40);
    ctx.fillStyle = 'rgba(11, 11, 14, 0.22)';
    for (const [x, y] of [[10, 10], [30, 10], [10, 30], [30, 30]]) {
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'grid') {
    setup(48);
    ctx.strokeStyle = 'rgba(11, 11, 14, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0.75);
    ctx.lineTo(48, 0.75);
    ctx.moveTo(0.75, 0);
    ctx.lineTo(0.75, 48);
    ctx.stroke();
  } else if (kind === 'stripes') {
    setup(32);
    ctx.fillStyle = 'rgba(255, 106, 61, 0.32)';
    for (let i = -32; i < 64; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 32);
      ctx.lineTo(i + 11, 32);
      ctx.lineTo(i + 43, 0);
      ctx.lineTo(i + 32, 0);
      ctx.closePath();
      ctx.fill();
    }
  } else if (kind === 'checks') {
    setup(56);
    const half = 28;
    ctx.fillStyle = 'rgba(255, 106, 61, 0.34)';
    ctx.fillRect(0, 0, half, half);
    ctx.fillRect(half, half, half, half);
    ctx.fillStyle = 'rgba(255, 106, 61, 0.2)';
    ctx.fillRect(half, 0, half, half);
    ctx.fillRect(0, half, half, half);
  } else if (kind === 'rings') {
    setup(56);
    ctx.strokeStyle = 'rgba(77, 124, 255, 0.38)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(28, 28, 17, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 106, 61, 0.5)';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.arc(56, 0, 3, 0, Math.PI * 2);
    ctx.arc(0, 56, 3, 0, Math.PI * 2);
    ctx.arc(56, 56, 3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    setup(72);
    for (const [x, y, r, color] of PATTERN_CONFETTI) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return canvas;
}

/** Build a repeating Fabric pattern for a `pattern:<kind>` background token. */
export function patternPaint(kind: string): Pattern | null {
  if (!PATTERN_KINDS.includes(kind as PatternKind)) return null;
  const tile = drawPatternTile(kind as PatternKind);
  if (!tile) return null;
  return new Pattern({ source: tile, repeat: 'repeat' });
}

/** Convert a CSS background (solid, linear-gradient or pattern token) to a Fabric paint value in artboard pixels. */
export function backgroundPaint(value: string, width: number, height: number): string | Gradient<'linear'> | Pattern {
  if (value.startsWith('pattern:')) {
    const pattern = patternPaint(value.slice('pattern:'.length));
    if (pattern) return pattern;
    return '#f4efe5';
  }
  const gradient = parseLinearGradient(value);
  if (!gradient) return value || '#f4efe5';
  const radians = (gradient.angle * Math.PI) / 180;
  const dx = Math.sin(radians);
  const dy = -Math.cos(radians);
  const cx = width / 2;
  const cy = height / 2;
  const length = Math.abs(width * dx) + Math.abs(height * dy);
  const coords = {
    x1: cx - (dx * length) / 2,
    y1: cy - (dy * length) / 2,
    x2: cx + (dx * length) / 2,
    y2: cy + (dy * length) / 2,
  };
  return new Gradient({
    type: 'linear',
    gradientUnits: 'pixels',
    coords,
    colorStops: gradient.stops,
  });
}

function pointerClient(e: MouseEvent | TouchEvent): { x: number; y: number } {
  if ('touches' in e && e.touches.length > 0) return { x: e.touches[0].clientX, y: e.touches[0].clientY };
  const mouse = e as MouseEvent;
  return { x: mouse.clientX, y: mouse.clientY };
}

function hexToShadowColor(color: string): string {
  const value = safeColor(color, '#000000');
  if (/^#[0-9a-fA-F]{6}$/.test(value)) return `${value}80`;
  if (/^#[0-9a-fA-F]{3}$/.test(value)) {
    const full = value
      .slice(1)
      .split('')
      .map((ch) => ch + ch)
      .join('');
    return `#${full}80`;
  }
  return value;
}

function baseObjectProps(id: string, name: string, kind: string): Record<string, unknown> {
  return {
    id,
    name,
    kind,
    locked: false,
    objectCaching: true,
    cornerColor: '#f5f1e8',
    cornerStrokeColor: '#0b0b0e',
    cornerStyle: 'circle',
    cornerSize: 10,
    transparentCorners: false,
    borderColor: '#ff6a3d',
    borderScaleFactor: 1.6,
    padding: 5,
    rotatingPointOffset: 28,
  };
}

export class EditorEngine {
  private canvas: Canvas | null = null;
  private host: HTMLElement | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private project: MyriadProject | null = null;
  private callbacks: EngineCallbacks;

  private histories = new Map<string, { stack: string[]; index: number }>();
  private restoring = true;
  private batchDepth = 0;
  private ready = false;
  private fitted = false;
  private destroyed = false;

  private tool: Tool = 'select';
  private brush = { color: '#ff6a3d', size: 18, opacity: 1 };
  private gridSize = 20;
  private showGrid = false;
  private snapToGrid = false;
  private showGuides = true;
  private guides: Guide[] = [];
  private spaceHeld = false;

  private saveState: SaveState = 'saved';
  private saveTimer: number | null = null;
  private commitTimer: number | null = null;
  private revision = 0;
  private loadingToken = 0;

  private clipboard: Record<string, unknown>[] | null = null;
  private panState: { x: number; y: number } | null = null;
  private draft: {
    kind: 'rect' | 'ellipse' | 'line';
    startX: number;
    startY: number;
    moved: boolean;
    obj: ExtraObject | null;
  } | null = null;

  private fontListener: (() => void) | null = null;
  private resizeHandler: (() => void) | null = null;

  constructor(callbacks: EngineCallbacks) {
    this.callbacks = callbacks;
  }

  // ---------------------------------------------------------------- lifecycle

  get isReady(): boolean {
    return this.ready && !this.destroyed;
  }

  getCanvas(): Canvas | null {
    return this.canvas;
  }

  getProject(): MyriadProject | null {
    return this.project;
  }

  async mount(canvasEl: HTMLCanvasElement, host: HTMLElement): Promise<void> {
    if (this.canvas) return;
    const width = Math.max(320, host.clientWidth || 960);
    const height = Math.max(240, host.clientHeight || 640);
    this.host = host;
    this.canvas = new Canvas(canvasEl, {
      width,
      height,
      backgroundColor: 'transparent',
      preserveObjectStacking: true,
      enableRetinaScaling: false,
      selection: true,
      selectionColor: 'rgba(255,106,61,0.08)',
      selectionBorderColor: '#ff6a3d',
      selectionLineWidth: 1.4,
      selectionDashArray: [6, 4],
      fireRightClick: false,
      stopContextMenu: true,
      uniformScaling: false,
      controlsAboveOverlay: true,
      allowTouchScrolling: false,
    });
    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(host);
    this.fontListener = () => {
      this.canvas?.requestRenderAll();
    };
    if (typeof document !== 'undefined' && document.fonts) {
      void document.fonts.ready.then(() => this.canvas?.requestRenderAll());
      document.fonts.addEventListener('loadingdone', this.fontListener);
    }
    this.ready = true;
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.commitTimer !== null) {
      window.clearTimeout(this.commitTimer);
      this.commitTimer = null;
      this.commit();
    }
    const finish = () => {
      if (this.saveTimer !== null) window.clearTimeout(this.saveTimer);
      this.resizeObserver?.disconnect();
      this.resizeObserver = null;
      if (this.fontListener && typeof document !== 'undefined' && document.fonts) {
        document.fonts.removeEventListener('loadingdone', this.fontListener);
      }
      if (this.resizeHandler) window.removeEventListener('resize', this.resizeHandler);
      this.canvas?.dispose();
      this.canvas = null;
      this.host = null;
    };
    if (this.project && this.canvas) {
      void this.saveNow(true).finally(finish);
    } else {
      finish();
    }
  }

  private handleResize(): void {
    const canvas = this.canvas;
    const host = this.host;
    if (!canvas || !host) return;
    const w = Math.max(160, host.clientWidth);
    const h = Math.max(160, host.clientHeight);
    if (Math.abs(w - canvas.getWidth()) < 1 && Math.abs(h - canvas.getHeight()) < 1) return;
    canvas.setDimensions({ width: w, height: h });
    if (this.project && !this.fitted && this.ready) {
      this.fitArtboard();
    } else {
      canvas.requestRenderAll();
      this.emit();
    }
  }

  // ------------------------------------------------------------------- events

  private bindEvents(): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const anyCanvas = canvas as unknown as {
      on: (event: string, handler: (e: never) => void) => void;
    };
    const on = (event: string, handler: (e: never) => void) => anyCanvas.on(event, handler);

    on('selection:created', () => this.emit());
    on('selection:updated', () => this.emit());
    on('selection:cleared', () => this.emit());
    on('object:added', ((e: { target?: ExtraObject }) => {
      if (this.restoring || this.batchDepth > 0) return;
      const target = e?.target;
      if (!target || target.id === ARTBOARD_ID) return;
      this.scheduleCommit(30);
    }) as (e: never) => void);
    on('object:removed', ((e: { target?: ExtraObject }) => {
      if (this.restoring || this.batchDepth > 0) return;
      if (e?.target?.id === ARTBOARD_ID) return;
      this.scheduleCommit(30);
    }) as (e: never) => void);
    on('object:modified', () => {
      if (this.restoring) return;
      this.guides = [];
      this.scheduleCommit(30);
    });
    on('object:moving', ((e: { target?: ExtraObject }) => {
      if (e?.target) this.applySnapping(e.target);
    }) as (e: never) => void);
    on('text:changed', () => {
      if (this.restoring) return;
      this.emit();
      this.scheduleCommit(450);
    });
    on('text:editing:exited', () => {
      if (!this.restoring) this.commit();
    });
    on('path:created', ((e: { path?: ExtraObject }) => {
      const path = e?.path;
      if (!path) return;
      Object.assign(path, {
        id: uid('obj'),
        name: 'Brush stroke',
        kind: 'drawing',
        locked: false,
        lab: undefined,
      });
      this.commit();
    }) as (e: never) => void);

    canvas.on('mouse:wheel', (opt) => {
      const event = opt.e;
      event.preventDefault();
      event.stopPropagation();
      if (!this.canvas) return;
      if (event.ctrlKey || event.metaKey) {
        const zoom = this.canvas.getZoom();
        const next = clamp(zoom * Math.pow(0.999, event.deltaY), MIN_ZOOM, MAX_ZOOM);
        this.canvas.zoomToPoint(new Point(event.offsetX, event.offsetY), next);
      } else {
        this.canvas.relativePan(new Point(-event.deltaX, -event.deltaY));
      }
      this.canvas.requestRenderAll();
      this.emit();
    });

    canvas.on('mouse:down', (opt) => this.onMouseDown(opt.e, opt.scenePoint));
    canvas.on('mouse:move', (opt) => this.onMouseMove(opt.e, opt.scenePoint));
    canvas.on('mouse:up', () => this.onMouseUp());

    this.resizeHandler = () => this.handleResize();
    window.addEventListener('resize', this.resizeHandler);
  }

  private scenePointFallback(e: MouseEvent | TouchEvent, provided?: Point): { x: number; y: number } {
    if (provided && Number.isFinite(provided.x) && Number.isFinite(provided.y)) {
      return { x: provided.x, y: provided.y };
    }
    if (!this.canvas) return { x: 0, y: 0 };
    try {
      const ptr = this.canvas.getScenePoint(e as MouseEvent);
      return { x: ptr.x, y: ptr.y };
    } catch {
      return { x: 0, y: 0 };
    }
  }

  private onMouseDown(e: MouseEvent | TouchEvent, scene?: Point): void {
    if (!this.canvas || !this.project) return;
    const active = this.canvas.getActiveObject() as (ExtraObject & { isEditing?: boolean }) | undefined;
    if (active?.isEditing) return;

    if (this.tool === 'hand' || this.spaceHeld) {
      this.panState = pointerClient(e);
      this.canvas.setCursor('grabbing');
      return;
    }
    if (this.tool === 'select' || this.tool === 'brush') return;

    const point = this.scenePointFallback(e, scene);
    const startX = point.x;
    const startY = point.y;
    let obj: ExtraObject;
    if (this.tool === 'rect') {
      obj = new Rect({
        left: startX,
        top: startY,
        width: 1,
        height: 1,
        fill: this.brush.color,
        strokeWidth: 0,
        ...baseObjectProps('', 'Rectangle', 'shape'),
      }) as ExtraObject;
    } else if (this.tool === 'ellipse') {
      obj = new Ellipse({
        left: startX,
        top: startY,
        rx: 1,
        ry: 1,
        fill: this.brush.color,
        strokeWidth: 0,
        ...baseObjectProps('', 'Ellipse', 'shape'),
      }) as ExtraObject;
    } else {
      obj = new Line([startX, startY, startX, startY], {
        stroke: this.brush.color,
        strokeWidth: Math.max(4, this.brush.size / 2),
        strokeLineCap: 'round',
        ...baseObjectProps('', 'Line', 'shape'),
        objectCaching: false,
      }) as ExtraObject;
    }
    this.batchDepth += 1;
    this.canvas.add(obj);
    this.draft = { kind: this.tool, startX, startY, moved: false, obj };
    this.canvas.requestRenderAll();
  }

  private onMouseMove(e: MouseEvent | TouchEvent, scene?: Point): void {
    if (!this.canvas) return;
    if (this.panState) {
      const client = pointerClient(e);
      const dx = client.x - this.panState.x;
      const dy = client.y - this.panState.y;
      this.panState = client;
      this.canvas.relativePan(new Point(dx, dy));
      this.canvas.requestRenderAll();
      this.emit();
      return;
    }
    if (!this.draft?.obj) return;
    const point = this.scenePointFallback(e, scene);
    const x = Math.min(this.draft.startX, point.x);
    const y = Math.min(this.draft.startY, point.y);
    const w = Math.abs(point.x - this.draft.startX);
    const h = Math.abs(point.y - this.draft.startY);
    if (w > 3 || h > 3) this.draft.moved = true;
    if (this.draft.kind === 'rect') {
      this.draft.obj.set({ left: x, top: y, width: Math.max(1, w), height: Math.max(1, h) });
    } else if (this.draft.kind === 'ellipse') {
      this.draft.obj.set({ left: x, top: y, rx: Math.max(0.5, w / 2), ry: Math.max(0.5, h / 2) });
    } else {
      (this.draft.obj as Line).set({ x2: point.x, y2: point.y });
    }
    this.draft.obj.setCoords();
    this.canvas.requestRenderAll();
  }

  private onMouseUp(): void {
    if (!this.canvas) return;
    if (this.panState) {
      this.panState = null;
      this.canvas.setCursor(this.spaceHeld || this.tool === 'hand' ? 'grab' : 'default');
      return;
    }
    if (!this.draft) return;
    const draft = this.draft;
    this.draft = null;
    const obj = draft.obj;
    this.batchDepth = Math.max(0, this.batchDepth - 1);
    if (!obj) return;
    if (!draft.moved) {
      this.restoring = true;
      this.canvas.remove(obj);
      this.restoring = false;
      this.canvas.requestRenderAll();
      return;
    }
    Object.assign(obj, {
      id: uid('obj'),
      name: draft.kind === 'rect' ? 'Rectangle' : draft.kind === 'ellipse' ? 'Ellipse' : 'Line',
      kind: 'shape',
      locked: false,
    });
    this.setTool('select');
    this.canvas.setActiveObject(obj);
    this.canvas.requestRenderAll();
    this.commit();
  }

  // ----------------------------------------------------------- project / load

  async initProject(project: MyriadProject): Promise<void> {
    if (!this.canvas) throw new Error('Canvas is not mounted');
    if (this.project) {
      this.flushPending();
      await this.saveNow(true);
    }
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    this.loadingToken += 1;
    this.project = {
      ...project,
      version: PROJECT_VERSION,
      background: typeof project.background === 'string' && project.background ? project.background : '#f4efe5',
      brand: cloneBrand(project.brand),
      uploads: [...project.uploads],
      pages: project.pages.length > 0 ? project.pages : [{ id: uid('page'), name: 'Page 1', json: null }],
    };
    if (!this.project.pages.some((page) => page.id === this.project!.activePageId)) {
      this.project.activePageId = this.project.pages[0].id;
    }
    this.histories.clear();
    this.fitted = false;
    this.saveState = 'saved';
    this.revision = 0;
    await this.activatePage(this.project.activePageId, true);
    this.fitArtboard();
    this.setTool('select');
    this.emit();
  }

  private currentPage(): PageData | null {
    if (!this.project) return null;
    return this.project.pages.find((page) => page.id === this.project!.activePageId) ?? this.project.pages[0] ?? null;
  }

  private getHistory(): { stack: string[]; index: number } {
    const page = this.currentPage();
    const pageId = page?.id ?? 'page';
    let history = this.histories.get(pageId);
    if (!history) {
      history = { stack: [], index: -1 };
      this.histories.set(pageId, history);
    }
    return history;
  }

  private async activatePage(pageId: string, fit: boolean): Promise<void> {
    const canvas = this.canvas;
    const project = this.project;
    if (!canvas || !project) return;
    const page = project.pages.find((p) => p.id === pageId) ?? project.pages[0];
    if (!page) return;
    project.activePageId = page.id;
    const token = ++this.loadingToken;
    this.restoring = true;
    canvas.discardActiveObject();
    try {
      if (page.json && Array.isArray((page.json as { objects?: unknown[] }).objects)) {
        await canvas.loadFromJSON(page.json);
      } else {
        canvas.clear();
      }
    } catch (error) {
      console.error('[Myriad] Could not load page, falling back to a blank page.', error);
      canvas.clear();
      page.json = null;
      this.callbacks.onToast?.('That page could not be fully restored, so it was reset to a blank page.', 'error');
    }
    if (token !== this.loadingToken) return;
    this.syncArtboard();
    this.applyAllLockStates();
    canvas.requestRenderAll();
    this.restoring = false;
    const history = this.getHistory();
    if (history.stack.length === 0) {
      const snapshot = JSON.stringify(this.serializeCanvas());
      history.stack = [snapshot];
      history.index = 0;
      page.json = JSON.parse(snapshot) as Record<string, unknown>;
    } else if (page.json === null) {
      const snapshot = JSON.stringify(this.serializeCanvas());
      history.stack = [snapshot];
      history.index = 0;
      page.json = JSON.parse(snapshot) as Record<string, unknown>;
    }
    if (fit) this.fitted = false;
    this.guides = [];
  }

  private applyAllLockStates(): void {
    if (!this.canvas) return;
    for (const obj of this.canvas.getObjects() as ExtraObject[]) {
      if (obj.id !== ARTBOARD_ID) this.applyLockState(obj);
    }
  }

  private applyLockState(obj: ExtraObject): void {
    if (obj.id === ARTBOARD_ID) return;
    const locked = Boolean(obj.locked);
    if (locked) {
      obj.set({
        selectable: false,
        evented: false,
        lockMovementX: true,
        lockMovementY: true,
        lockRotation: true,
        lockScalingX: true,
        lockScalingY: true,
        hasControls: false,
        hoverCursor: 'default',
      });
    } else {
      obj.set({
        selectable: true,
        evented: true,
        lockMovementX: false,
        lockMovementY: false,
        lockRotation: false,
        lockScalingX: false,
        lockScalingY: false,
        hasControls: true,
        hoverCursor: 'move',
      });
    }
    obj.setCoords();
  }

  private makeArtboardBackground(): ExtraObject {
    const project = this.project!;
    const bg = new Rect({
      left: 0,
      top: 0,
      width: project.width,
      height: project.height,
      selectable: false,
      evented: false,
      hasControls: false,
      hasBorders: false,
      lockMovementX: true,
      lockMovementY: true,
      strokeWidth: 0,
      objectCaching: false,
      hoverCursor: 'default',
    }) as ExtraObject;
    Object.assign(bg, { id: ARTBOARD_ID, name: 'Artboard', kind: 'artboard' });
    return bg;
  }

  private getBackgroundObject(): ExtraObject | null {
    if (!this.canvas) return null;
    const objects = this.canvas.getObjects() as ExtraObject[];
    return objects.find((obj) => obj.id === ARTBOARD_ID) ?? null;
  }

  /** Enforce artboard dimensions, background, and z-order after every page load or resize. */
  private syncArtboard(): void {
    const canvas = this.canvas;
    const project = this.project;
    if (!canvas || !project) return;
    let bg = this.getBackgroundObject();
    if (!bg) {
      bg = this.makeArtboardBackground();
      const wasRestoring = this.restoring;
      this.restoring = true;
      canvas.insertAt(0, bg);
      this.restoring = wasRestoring;
    }
    const objects = canvas.getObjects() as ExtraObject[];
    if (objects[0] !== bg) {
      const wasRestoring = this.restoring;
      this.restoring = true;
      canvas.moveObjectTo(bg, 0);
      this.restoring = wasRestoring;
    }
    bg.set({
      left: 0,
      top: 0,
      width: project.width,
      height: project.height,
      fill: backgroundPaint(project.background, project.width, project.height),
      selectable: false,
      evented: false,
      hasControls: false,
      hasBorders: false,
      strokeWidth: 0,
      opacity: 1,
      angle: 0,
      scaleX: 1,
      scaleY: 1,
      visible: true,
    });
    bg.setCoords();
    canvaRequestRender(canvas);
  }

  // ------------------------------------------------------------- history/save

  private scheduleCommit(delay = 0): void {
    if (this.restoring || this.batchDepth > 0 || !this.canvas || !this.project) return;
    if (this.commitTimer !== null) window.clearTimeout(this.commitTimer);
    this.commitTimer = window.setTimeout(() => {
      this.commitTimer = null;
      this.commit();
    }, delay);
  }

  flushPending(): void {
    if (this.commitTimer !== null) {
      window.clearTimeout(this.commitTimer);
      this.commitTimer = null;
      this.commit();
    }
  }

  serializeCanvas(): Record<string, unknown> {
    const canvas = this.canvas;
    if (!canvas) return { objects: [] };
    const json = canvas.toObject(EXTRA_PROPS) as Record<string, unknown>;
    delete json.width;
    delete json.height;
    return json;
  }

  commit(): void {
    const canvas = this.canvas;
    const project = this.project;
    if (!canvas || !project || this.restoring || this.batchDepth > 0) return;
    const page = this.currentPage();
    if (!page) return;
    const serialized = JSON.stringify(this.serializeCanvas());
    page.json = JSON.parse(serialized) as Record<string, unknown>;
    const history = this.getHistory();
    if (history.index >= 0 && history.stack[history.index] === serialized) return;
    const stack = history.stack.slice(0, history.index + 1);
    stack.push(serialized);
    while (stack.length > MAX_HISTORY) stack.shift();
    history.stack = stack;
    history.index = stack.length - 1;
    this.markDirty();
    this.emit();
    this.scheduleSave();
  }

  private resetHistoryToCurrent(): void {
    const page = this.currentPage();
    if (!page) return;
    const serialized = JSON.stringify(this.serializeCanvas());
    page.json = JSON.parse(serialized) as Record<string, unknown>;
    this.histories.set(page.id, { stack: [serialized], index: 0 });
    this.markDirty();
  }

  private markDirty(): void {
    this.saveState = 'dirty';
    this.revision += 1;
  }

  private scheduleSave(delay = 800): void {
    if (this.saveTimer !== null) window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => {
      this.saveTimer = null;
      void this.saveNow(false);
    }, delay);
  }

  async saveNow(force = false): Promise<void> {
    if (!this.canvas || !this.project) return;
    if (!force) {
      this.flushPending();
    } else if (this.commitTimer !== null) {
      window.clearTimeout(this.commitTimer);
      this.commitTimer = null;
      this.commit();
    }
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    const project = this.project;
    project.updatedAt = Date.now();
    const capturedRevision = this.revision;
    this.saveState = 'saving';
    this.emit();
    const payload = JSON.parse(JSON.stringify(project)) as MyriadProject;
    try {
      await putProject(payload);
      if (this.project?.id === project.id && this.revision === capturedRevision) {
        this.saveState = 'saved';
      } else if (this.project?.id === project.id && this.saveState === 'saving') {
        this.saveState = 'dirty';
      }
      this.callbacks.onProjectsChanged?.();
    } catch (error) {
      console.error('[Myriad] Save failed', error);
      this.saveState = 'dirty';
      this.callbacks.onToast?.('Autosave failed. Use Export → Project JSON to keep a copy of your work.', 'error');
    }
    this.emit();
  }

  canUndo(): boolean {
    const history = this.getHistory();
    return history.index > 0;
  }

  canRedo(): boolean {
    const history = this.getHistory();
    return history.index >= 0 && history.index < history.stack.length - 1;
  }

  async undo(): Promise<void> {
    if (!this.canvas) return;
    if (this.commitTimer !== null) {
      window.clearTimeout(this.commitTimer);
      this.commitTimer = null;
      this.commit();
    }
    const history = this.getHistory();
    if (history.index <= 0) return;
    history.index -= 1;
    await this.restoreHistorySnapshot(history.stack[history.index]);
  }

  async redo(): Promise<void> {
    if (!this.canvas) return;
    if (this.commitTimer !== null) {
      window.clearTimeout(this.commitTimer);
      this.commitTimer = null;
      this.commit();
    }
    const history = this.getHistory();
    if (history.index >= history.stack.length - 1) return;
    history.index += 1;
    await this.restoreHistorySnapshot(history.stack[history.index]);
  }

  private async restoreHistorySnapshot(snapshot: string): Promise<void> {
    const canvas = this.canvas;
    const page = this.currentPage();
    if (!canvas || !page) return;
    const token = ++this.loadingToken;
    this.restoring = true;
    try {
      await canvas.loadFromJSON(JSON.parse(snapshot) as Record<string, unknown>);
      if (token !== this.loadingToken) return;
      page.json = JSON.parse(snapshot) as Record<string, unknown>;
      this.syncArtboard();
      this.applyAllLockStates();
    } catch (error) {
      console.error('[Myriad] History restore failed', error);
      this.callbacks.onToast?.('Could not restore that history step.', 'error');
    } finally {
      this.restoring = false;
      this.guides = [];
      canvas.requestRenderAll();
      this.markDirty();
      this.emit();
      this.scheduleSave();
    }
  }

  // ----------------------------------------------------------------- snapshot

  getSnapshot(): EditorSnapshot {
    return this.buildSnapshot();
  }

  private emit(): void {
    if (this.destroyed) return;
    this.callbacks.onSnapshot(this.buildSnapshot());
  }

  private buildSnapshot(): EditorSnapshot {
    const canvas = this.canvas;
    const project = this.project;
    const vpt = canvas?.viewportTransform ?? [1, 0, 0, 1, 0, 0];
    const layers: LayerInfo[] = [];
    const selectedIds: string[] = [];
    let activeProps: SelectedProps | null = null;
    let selectedCount = 0;

    if (canvas) {
      const active = canvas.getActiveObject() as (ExtraObject & { getObjects?: () => ExtraObject[] }) | undefined;
      if (active) {
        if (active.type === 'activeselection' && typeof active.getObjects === 'function') {
          const children = active.getObjects();
          selectedIds.push(...children.map((child) => child.id ?? ''));
          selectedCount = children.length;
        } else {
          if (active.id) selectedIds.push(active.id);
          selectedCount = 1;
          activeProps = this.describeObject(active);
        }
      }
      const objects = canvas.getObjects() as ExtraObject[];
      for (let i = objects.length - 1; i >= 0; i -= 1) {
        const obj = objects[i];
        if (obj.id === ARTBOARD_ID) continue;
        layers.push({
          id: obj.id ?? `__missing_${i}`,
          name: obj.name || this.defaultName(obj),
          type: obj.kind || String(obj.type ?? 'object'),
          visible: obj.visible !== false,
          locked: Boolean(obj.locked),
          selected: Boolean(obj.id && selectedIds.includes(obj.id)),
          isGroup: obj.type === 'group',
        });
      }
    }

    return {
      ready: this.ready,
      projectId: project?.id ?? '',
      name: project?.name ?? 'Untitled design',
      width: project?.width ?? 1080,
      height: project?.height ?? 1080,
      pages: (project?.pages ?? []).map((page) => ({ id: page.id, name: page.name })),
      activePageId: project?.activePageId ?? '',
      uploads: project?.uploads ?? [],
      layers,
      selectedIds,
      selectedCount,
      active: activeProps,
      viewport: { zoom: vpt[0] || 1, tx: vpt[4] || 0, ty: vpt[5] || 0 },
      canUndo: this.canUndo(),
      canRedo: this.canRedo(),
      guides: [...this.guides],
      background: project?.background ?? '#f4efe5',
      gridSize: this.gridSize,
      showGrid: this.showGrid,
      snapToGrid: this.snapToGrid,
      showGuides: this.showGuides,
      tool: this.tool,
      brush: { ...this.brush },
      brand: project ? cloneBrand(project.brand) : cloneBrand({ name: 'Myriad Studio', colors: [], headingFont: 'Syne', bodyFont: 'Manrope' }),
      saveState: this.saveState,
    };
  }

  private describeObject(obj: ExtraObject): SelectedProps {
    const isText = obj instanceof Textbox;
    const isImage = obj instanceof FabricImage;
    const isRect = obj instanceof Rect;
    const fill = typeof obj.fill === 'string' ? obj.fill : isText ? '#f4efe5' : '#ff6a3d';
    const stroke = typeof obj.stroke === 'string' ? obj.stroke : '';
    let kind: SelectedProps['kind'] = 'shape';
    if (isText) kind = 'text';
    else if (isImage) kind = 'image';
    else if (obj.type === 'group') kind = 'group';
    else if (obj.kind === 'drawing' || obj.type === 'path') kind = 'drawing';
    const shadow = obj.shadow instanceof Shadow ? obj.shadow : null;
    const props: SelectedProps = {
      id: obj.id ?? '',
      type: String(obj.type ?? 'object'),
      kind,
      name: obj.name || this.defaultName(obj),
      left: safeNumber(obj.left),
      top: safeNumber(obj.top),
      width: obj.getScaledWidth(),
      height: obj.getScaledHeight(),
      angle: safeNumber(obj.angle),
      opacity: safeNumber(obj.opacity, 1),
      blendMode: obj.globalCompositeOperation || 'source-over',
      fill,
      stroke,
      strokeWidth: safeNumber(obj.strokeWidth),
      rx: isRect ? safeNumber(obj.rx) : 0,
      skewX: safeNumber(obj.skewX),
      skewY: safeNumber(obj.skewY),
      flipX: Boolean(obj.flipX),
      flipY: Boolean(obj.flipY),
      visible: obj.visible !== false,
      locked: Boolean(obj.locked),
      shadow: shadow
        ? {
            enabled: true,
            color: typeof shadow.color === 'string' ? shadow.color.slice(0, 7) : '#000000',
            blur: safeNumber(shadow.blur, 12),
            offsetX: safeNumber(shadow.offsetX),
            offsetY: safeNumber(shadow.offsetY),
          }
        : { enabled: false, color: '#000000', blur: 18, offsetX: 8, offsetY: 12 },
    };
    if (isText) {
      const fontSize = safeNumber(obj.fontSize, 48);
      props.text = {
        text: obj.text ?? '',
        fontFamily: obj.fontFamily ?? 'Manrope',
        fontSize,
        fontWeight: (obj.fontWeight as number | string) ?? 500,
        textAlign: (obj.textAlign as TextProps['textAlign']) ?? 'left',
        lineHeight: safeNumber(obj.lineHeight, 1.16),
        letterSpacing: (safeNumber(obj.charSpacing) * fontSize) / 1000,
        italic: obj.fontStyle === 'italic',
        underline: Boolean(obj.underline),
        fill,
      };
    }
    if (isImage) {
      props.lab = { ...DEFAULT_IMAGE_LAB, ...((obj as ExtraObject).lab ?? {}) };
    }
    return props;
  }

  private defaultName(obj: ExtraObject): string {
    const type = obj.type ?? 'object';
    if (type === 'textbox' || obj instanceof Textbox) return 'Text';
    if (obj instanceof FabricImage) return 'Image';
    if (obj instanceof Rect) return 'Rectangle';
    if (obj instanceof Ellipse) return 'Ellipse';
    if (obj instanceof Line) return 'Line';
    if (type === 'path') return 'Brush stroke';
    if (type === 'group') return 'Group';
    return 'Layer';
  }

  // -------------------------------------------------------- viewport / tools

  fitArtboard(padding = 72): void {
    const canvas = this.canvas;
    const project = this.project;
    if (!canvas || !project) return;
    const cw = canvas.getWidth();
    const ch = canvas.getHeight();
    const usableW = Math.max(80, cw - padding * 2);
    const usableH = Math.max(80, ch - padding * 2);
    const zoom = clamp(Math.min(usableW / project.width, usableH / project.height), MIN_ZOOM, 1.6);
    const tx = (cw - project.width * zoom) / 2;
    const ty = (ch - project.height * zoom) / 2;
    canvas.setViewportTransform([zoom, 0, 0, zoom, tx, ty]);
    canvas.requestRenderAll();
    this.fitted = true;
    this.emit();
  }

  setZoom(value: number, point?: { x: number; y: number }): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const next = clamp(value, MIN_ZOOM, MAX_ZOOM);
    const center = point ? new Point(point.x, point.y) : new Point(canvas.getWidth() / 2, canvas.getHeight() / 2);
    canvas.zoomToPoint(center, next);
    canvas.requestRenderAll();
    this.emit();
  }

  zoomBy(factor: number): void {
    if (!this.canvas) return;
    this.setZoom(this.canvas.getZoom() * factor);
  }

  zoomToActual(): void {
    const canvas = this.canvas;
    const project = this.project;
    if (!canvas || !project) return;
    const tx = (canvas.getWidth() - project.width) / 2;
    const ty = (canvas.getHeight() - project.height) / 2;
    canvas.setViewportTransform([1, 0, 0, 1, tx, ty]);
    canvas.requestRenderAll();
    this.emit();
  }

  centerArtboard(): void {
    const canvas = this.canvas;
    const project = this.project;
    if (!canvas || !project) return;
    const zoom = canvas.getZoom();
    canvas.setViewportTransform([zoom, 0, 0, zoom, (canvas.getWidth() - project.width * zoom) / 2, (canvas.getHeight() - project.height * zoom) / 2]);
    canvas.requestRenderAll();
    this.emit();
  }

  setTool(tool: Tool): void {
    const canvas = this.canvas;
    if (!canvas) return;
    this.tool = tool;
    this.spaceHeld = false;
    this.draft = null;
    this.panState = null;
    this.guides = [];
    const isBrush = tool === 'brush';
    canvas.isDrawingMode = isBrush;
    canvas.selection = tool === 'select';
    canvas.skipTargetFind = tool !== 'select';
    canvas.defaultCursor = tool === 'hand' ? 'grab' : tool === 'select' ? 'default' : 'crosshair';
    canvas.freeDrawingCursor = 'crosshair';
    if (isBrush) {
      const brush = new PencilBrush(canvas);
      brush.color = this.brushColor();
      brush.width = this.brush.size;
      brush.strokeLineCap = 'round';
      brush.strokeLineJoin = 'round';
      canvas.freeDrawingBrush = brush;
    }
    if (tool !== 'select') canvas.discardActiveObject();
    canvas.requestRenderAll();
    this.emit();
  }

  private brushColor(): string {
    const opacity = clamp(this.brush.opacity, 0, 1);
    const hex = this.brush.color;
    if (!/^#[0-9a-fA-F]{6}$/.test(hex) || opacity >= 0.999) return hex;
    const num = Number.parseInt(hex.slice(1), 16);
    return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${opacity})`;
  }

  setBrush(patch: Partial<{ color: string; size: number; opacity: number }>): void {
    if (patch.color !== undefined) this.brush.color = safeColor(patch.color, this.brush.color);
    if (patch.size !== undefined) this.brush.size = clamp(safeNumber(patch.size, this.brush.size), 1, 300);
    if (patch.opacity !== undefined) this.brush.opacity = clamp(safeNumber(patch.opacity, this.brush.opacity), 0.05, 1);
    if (this.canvas?.isDrawingMode && this.canvas.freeDrawingBrush) {
      this.canvas.freeDrawingBrush.color = this.brushColor();
      this.canvas.freeDrawingBrush.width = this.brush.size;
    }
    this.emit();
  }

  setSpaceHeld(held: boolean): void {
    if (this.spaceHeld === held) return;
    this.spaceHeld = held;
    const canvas = this.canvas;
    if (!canvas) return;
    if (held) {
      canvas.selection = false;
      canvas.skipTargetFind = true;
      canvas.defaultCursor = 'grab';
      canvas.setCursor('grab');
    } else {
      this.setTool(this.tool);
    }
  }

  setGridSettings(patch: Partial<{ gridSize: number; showGrid: boolean; snapToGrid: boolean; showGuides: boolean }>): void {
    if (patch.gridSize !== undefined) this.gridSize = clamp(Math.round(safeNumber(patch.gridSize, this.gridSize)), 4, 400);
    if (patch.showGrid !== undefined) this.showGrid = patch.showGrid;
    if (patch.snapToGrid !== undefined) this.snapToGrid = patch.snapToGrid;
    if (patch.showGuides !== undefined) this.showGuides = patch.showGuides;
    this.emit();
  }

  private applySnapping(target: ExtraObject): void {
    const canvas = this.canvas;
    const project = this.project;
    if (!canvas || !project) return;
    target.setCoords();
    const rect = target.getBoundingRect();
    const threshold = 7 / Math.max(canvas.getZoom(), 0.2);
    const xLines: { value: number; guide: number }[] = [
      { value: 0, guide: 0 },
      { value: project.width / 2, guide: project.width / 2 },
      { value: project.width, guide: project.width },
    ];
    const yLines: { value: number; guide: number }[] = [
      { value: 0, guide: 0 },
      { value: project.height / 2, guide: project.height / 2 },
      { value: project.height, guide: project.height },
    ];
    const activeChildren = new Set<ExtraObject>(
      target.type === 'activeselection' && typeof (target as unknown as { getObjects?: () => ExtraObject[] }).getObjects === 'function'
        ? (target as unknown as { getObjects: () => ExtraObject[] }).getObjects()
        : [target],
    );
    for (const other of canvas.getObjects() as ExtraObject[]) {
      if (activeChildren.has(other) || other.id === ARTBOARD_ID || other.visible === false) continue;
      const r = other.getBoundingRect();
      xLines.push({ value: r.left, guide: r.left }, { value: r.left + r.width / 2, guide: r.left + r.width / 2 }, { value: r.left + r.width, guide: r.left + r.width });
      yLines.push({ value: r.top, guide: r.top }, { value: r.top + r.height / 2, guide: r.top + r.height / 2 }, { value: r.top + r.height, guide: r.top + r.height });
    }
    const xCandidates = [rect.left, rect.left + rect.width / 2, rect.left + rect.width];
    const yCandidates = [rect.top, rect.top + rect.height / 2, rect.top + rect.height];
    let bestX: { delta: number; guide: number } | null = null;
    for (const line of xLines) {
      for (const candidate of xCandidates) {
        const delta = line.value - candidate;
        if (Math.abs(delta) <= threshold && (!bestX || Math.abs(delta) < Math.abs(bestX.delta))) {
          bestX = { delta, guide: line.guide };
        }
      }
    }
    let bestY: { delta: number; guide: number } | null = null;
    for (const line of yLines) {
      for (const candidate of yCandidates) {
        const delta = line.value - candidate;
        if (Math.abs(delta) <= threshold && (!bestY || Math.abs(delta) < Math.abs(bestY.delta))) {
          bestY = { delta, guide: line.guide };
        }
      }
    }
    let dx = bestX?.delta ?? 0;
    let dy = bestY?.delta ?? 0;
    if (!bestX && this.snapToGrid) {
      dx = Math.round(rect.left / this.gridSize) * this.gridSize - rect.left;
      bestX = { delta: dx, guide: Math.round(rect.left / this.gridSize) * this.gridSize };
    }
    if (!bestY && this.snapToGrid) {
      dy = Math.round(rect.top / this.gridSize) * this.gridSize - rect.top;
      bestY = { delta: dy, guide: Math.round(rect.top / this.gridSize) * this.gridSize };
    }
    if (dx !== 0 || dy !== 0) {
      target.set({ left: safeNumber(target.left) + dx, top: safeNumber(target.top) + dy });
      target.setCoords();
    }
    const nextGuides: Guide[] = [];
    if (bestX && this.snapToGrid && !xLines.some((line) => line.guide === bestX!.guide)) {
      // Grid snap guides are only displayed when guides are enabled; keep them out of artboard snaps.
    } else if (bestX) {
      nextGuides.push({ axis: 'x', value: bestX.guide });
    }
    if (bestY && !(this.snapToGrid && !yLines.some((line) => line.guide === bestY!.guide))) {
      nextGuides.push({ axis: 'y', value: bestY.guide });
    }
    this.guides = nextGuides;
    this.emit();
  }

  // -------------------------------------------------------------- page / meta

  setName(name: string): void {
    if (!this.project) return;
    const next = name.slice(0, 120);
    if (next === this.project.name) return;
    this.project.name = next || 'Untitled design';
    this.markDirty();
    this.emit();
    this.scheduleSave(600);
  }

  setBrand(brand: BrandKit): void {
    if (!this.project) return;
    this.project.brand = cloneBrand(brand);
    persistBrand(this.project.brand);
    this.markDirty();
    this.emit();
    this.scheduleSave(400);
  }

  private setBackground(fill: string): void {
    if (!this.project) return;
    this.project.background = fill;
    const bg = this.getBackgroundObject();
    if (bg) {
      bg.set({ fill: backgroundPaint(fill, this.project.width, this.project.height) });
      bg.setCoords();
      this.canvas?.requestRenderAll();
    }
  }

  setBackgroundFill(fill: string): void {
    if (!this.project || !this.canvas) return;
    this.setBackground(fill);
    this.commit();
  }

  setArtboardSize(width: number, height: number): void {
    if (!this.project || !this.canvas) return;
    const w = clamp(Math.round(safeNumber(width, this.project.width)), 64, 10000);
    const h = clamp(Math.round(safeNumber(height, this.project.height)), 64, 10000);
    if (w === this.project.width && h === this.project.height) return;
    this.project.width = w;
    this.project.height = h;
    this.syncArtboard();
    this.fitArtboard();
    this.commit();
  }

  async addPage(): Promise<void> {
    if (!this.project) return;
    this.flushPending();
    this.commit();
    const id = uid('page');
    this.project.pages.push({ id, name: `Page ${this.project.pages.length + 1}`, json: null });
    this.project.activePageId = id;
    await this.activatePage(id, false);
    this.markDirty();
    this.emit();
    this.scheduleSave(300);
  }

  async duplicatePage(): Promise<void> {
    if (!this.project) return;
    this.flushPending();
    this.commit();
    const source = this.currentPage();
    if (!source) return;
    const id = uid('page');
    this.project.pages.push({
      id,
      name: `${source.name} copy`.slice(0, 80),
      json: source.json ? (JSON.parse(JSON.stringify(source.json)) as Record<string, unknown>) : null,
    });
    this.project.activePageId = id;
    this.histories.delete(id);
    await this.activatePage(id, false);
    this.markDirty();
    this.emit();
    this.scheduleSave(300);
  }

  async switchPage(pageId: string): Promise<void> {
    if (!this.project || pageId === this.project.activePageId) return;
    if (!this.project.pages.some((page) => page.id === pageId)) return;
    this.flushPending();
    const current = this.currentPage();
    if (current) current.json = JSON.parse(JSON.stringify(this.serializeCanvas())) as Record<string, unknown>;
    await this.activatePage(pageId, false);
    this.emit();
    this.scheduleSave(300);
  }

  async deletePage(pageId: string): Promise<boolean> {
    if (!this.project || this.project.pages.length <= 1) return false;
    this.flushPending();
    const index = this.project.pages.findIndex((page) => page.id === pageId);
    if (index < 0) return false;
    this.project.pages.splice(index, 1);
    this.histories.delete(pageId);
    if (this.project.activePageId === pageId) {
      const next = this.project.pages[Math.min(index, this.project.pages.length - 1)];
      await this.activatePage(next.id, false);
    }
    this.markDirty();
    this.emit();
    this.scheduleSave(300);
    return true;
  }

  renamePage(pageId: string, name: string): void {
    if (!this.project) return;
    const page = this.project.pages.find((p) => p.id === pageId);
    if (!page) return;
    page.name = name.trim().slice(0, 60) || page.name;
    this.markDirty();
    this.emit();
    this.scheduleSave(400);
  }

  // ------------------------------------------------------- template materialise

  private async ensureFonts(): Promise<void> {
    if (typeof document === 'undefined' || !document.fonts) return;
    const loads = FONT_OPTIONS.map((font) => document.fonts.load(`600 40px "${font.family}"`).catch(() => null));
    await Promise.race([Promise.all(loads), new Promise((resolve) => window.setTimeout(resolve, 1800))]);
  }

  private elementToObject(el: TemplateElement, prefix: string): ExtraObject {
    const id = uid(prefix);
    const size = clamp(safeNumber(el.size, 32), 6, 900);
    const opacity = clamp(safeNumber(el.opacity, 1), 0, 1);
    const strokeWidth = clamp(safeNumber(el.strokeWidth, 0), 0, 200);
    if (el.type === 'text') {
      const text = typeof el.text === 'string' && el.text.length > 0 ? el.text : 'Text';
      const firstLine = text.split('\n')[0].trim().slice(0, 26);
      const obj = new Textbox(text, {
        left: safeNumber(el.x),
        top: safeNumber(el.y),
        width: Math.max(20, safeNumber(el.w, 300)),
        fontFamily: el.font || 'Manrope',
        fontSize: size,
        fontWeight: el.weight ?? 500,
        fill: safeColor(el.fill, '#0b0b0e'),
        textAlign: el.align ?? 'left',
        lineHeight: clamp(safeNumber(el.lineHeight, 1.16), 0.5, 3),
        charSpacing: ((safeNumber(el.letterSpacing) / size) * 1000) || 0,
        fontStyle: el.italic ? 'italic' : 'normal',
        opacity,
        strokeWidth: 0,
        ...baseObjectProps(id, `Text — ${firstLine || 'Text'}`, 'text'),
      }) as ExtraObject;
      return obj;
    }
    if (el.type === 'rect') {
      return new Rect({
        left: safeNumber(el.x),
        top: safeNumber(el.y),
        width: Math.max(1, safeNumber(el.w)),
        height: Math.max(1, safeNumber(el.h)),
        fill: safeColor(el.fill, 'transparent'),
        stroke: el.stroke ? safeColor(el.stroke, '#0b0b0e') : null,
        strokeWidth,
        rx: safeNumber(el.rx),
        ry: safeNumber(el.rx),
        opacity,
        ...baseObjectProps(id, 'Panel', 'shape'),
      }) as ExtraObject;
    }
    if (el.type === 'ellipse') {
      return new Ellipse({
        left: safeNumber(el.x),
        top: safeNumber(el.y),
        rx: Math.max(0.5, safeNumber(el.w) / 2),
        ry: Math.max(0.5, safeNumber(el.h) / 2),
        fill: safeColor(el.fill, 'transparent'),
        stroke: el.stroke ? safeColor(el.stroke, '#0b0b0e') : null,
        strokeWidth,
        opacity,
        ...baseObjectProps(id, 'Circle', 'shape'),
      }) as ExtraObject;
    }
    return new Line([safeNumber(el.x), safeNumber(el.y), safeNumber(el.x) + safeNumber(el.w), safeNumber(el.y) + safeNumber(el.h)], {
      stroke: safeColor(el.stroke, '#0b0b0e'),
      strokeWidth: Math.max(1, strokeWidth || 2),
      opacity,
      ...baseObjectProps(id, 'Rule', 'shape'),
      objectCaching: false,
    }) as ExtraObject;
  }

  async applyTemplate(template: TemplateDef): Promise<void> {
    const canvas = this.canvas;
    const project = this.project;
    if (!canvas || !project) return;
    await this.ensureFonts();
    this.flushPending();
    this.restoring = true;
    this.batchDepth += 1;
    try {
      project.width = template.width;
      project.height = template.height;
      project.background = template.background;
      canvas.clear();
      const bg = this.makeArtboardBackground();
      bg.set({ fill: backgroundPaint(project.background, project.width, project.height) });
      canvas.add(bg);
      const objects = template.elements.map((el) => this.elementToObject(el, 'tpl'));
      if (objects.length > 0) canvas.add(...objects);
      canvas.discardActiveObject();
      canvas.requestRenderAll();
    } finally {
      this.batchDepth = Math.max(0, this.batchDepth - 1);
      this.restoring = false;
    }
    this.resetHistoryToCurrent();
    this.fitArtboard();
    this.emit();
    this.scheduleSave(200);
  }

  addDesignElements(elements: TemplateElement[], options: { background?: string } = {}): number {
    const canvas = this.canvas;
    if (!canvas) return 0;
    this.flushPending();
    this.batchDepth += 1;
    const created: ExtraObject[] = [];
    try {
      if (options.background) this.setBackground(options.background);
      for (const el of elements) {
        const obj = this.elementToObject(el, 'gen');
        created.push(obj);
      }
      if (created.length > 0) canvas.add(...created);
      canvas.requestRenderAll();
    } finally {
      this.batchDepth = Math.max(0, this.batchDepth - 1);
    }
    if (created.length > 0) {
      canvas.discardActiveObject();
      canvas.setActiveObject(created[created.length - 1]);
      canvas.requestRenderAll();
      this.commit();
    }
    return created.length;
  }

  // -------------------------------------------------------- object operations

  private getActiveObjects(): ExtraObject[] {
    const active = this.canvas?.getActiveObject() as (ExtraObject & { getObjects?: () => ExtraObject[] }) | undefined;
    if (!active) return [];
    if (active.type === 'activeselection' && typeof active.getObjects === 'function') return active.getObjects();
    return [active];
  }

  private worldCenter(): { x: number; y: number } {
    const project = this.project;
    return { x: (project?.width ?? 1080) / 2, y: (project?.height ?? 1080) / 2 };
  }

  addShape(kind: ShapeKind, options: { color?: string; width?: number; height?: number } = {}): void {
    const canvas = this.canvas;
    const project = this.project;
    if (!canvas || !project) return;
    this.setTool('select');
    const center = this.worldCenter();
    const color = safeColor(options.color, '#ff6a3d');
    const isLine = kind === 'line';
    const w = options.width ?? (isLine ? 320 : 300);
    const h = options.height ?? (isLine ? 0 : kind === 'pill' ? 120 : 220);
    const id = uid('obj');
    const offset = ((this.project?.pages.length ?? 1) % 3) * 6;
    const left = center.x - w / 2 + offset;
    const top = center.y - h / 2 + offset;
    const name = SHAPE_NAMES[kind] ?? 'Shape';
    let obj: ExtraObject;
    if (kind === 'rect' || kind === 'pill') {
      const rx = kind === 'pill' ? Math.min(h / 2, 9999) : 12;
      obj = new Rect({
        left,
        top,
        width: w,
        height: h,
        fill: color,
        rx,
        ry: rx,
        strokeWidth: 0,
        ...baseObjectProps(id, name, 'shape'),
      }) as ExtraObject;
    } else if (kind === 'ellipse') {
      obj = new Ellipse({
        left,
        top,
        rx: w / 2,
        ry: h / 2,
        fill: color,
        strokeWidth: 0,
        ...baseObjectProps(id, name, 'shape'),
      }) as ExtraObject;
    } else if (isLine) {
      obj = new Line([center.x - w / 2, center.y, center.x + w / 2, center.y], {
        stroke: color,
        strokeWidth: 8,
        strokeLineCap: 'round',
        ...baseObjectProps(id, name, 'shape'),
        objectCaching: false,
      }) as ExtraObject;
    } else if (kind === 'triangle') {
      obj = new Triangle({
        left,
        top,
        width: w,
        height: h,
        fill: color,
        strokeWidth: 0,
        ...baseObjectProps(id, name, 'shape'),
      }) as ExtraObject;
    } else {
      obj = new Polygon(shapePolygonPoints(kind, w, h), {
        left,
        top,
        fill: color,
        strokeWidth: 0,
        ...baseObjectProps(id, name, 'shape'),
        objectCaching: false,
      }) as ExtraObject;
    }
    canvas.add(obj);
    canvas.setActiveObject(obj);
    canvas.requestRenderAll();
    this.commit();
  }

  // ------------------------------------------------------------------ collages

  /** Add a photo-grid layout as placeholder frames. Select a frame, then place an upload to fill it. */
  addCollage(layoutId: string): void {
    const layout = findCollageLayout(layoutId);
    const canvas = this.canvas;
    const project = this.project;
    if (!layout || !canvas || !project) return;
    this.setTool('select');
    const W = project.width;
    const H = project.height;
    const strokeW = clamp(Math.min(W, H) * 0.005, 2, 7);
    this.batchDepth += 1;
    const frames: ExtraObject[] = [];
    try {
      layout.frames.forEach((frame, index) => {
        const fw = frame.w * W;
        const fh = frame.h * H;
        const radius = Math.min(fw, fh) * 0.05;
        const rect = new Rect({
          left: frame.x * W,
          top: frame.y * H,
          width: fw,
          height: fh,
          rx: radius,
          ry: radius,
          fill: 'rgba(255, 106, 61, 0.10)',
          stroke: '#ff6a3d',
          strokeWidth: strokeW,
          strokeDashArray: [strokeW * 3.2, strokeW * 2.4],
          strokeUniform: true,
          ...baseObjectProps(uid('obj'), `Photo ${index + 1}`, 'shape'),
        }) as ExtraObject;
        rect.frame = true;
        canvas.add(rect);
        frames.push(rect);
      });
    } finally {
      this.batchDepth -= 1;
    }
    const first = frames[0];
    if (first) canvas.setActiveObject(first);
    canvas.requestRenderAll();
    this.emit();
    this.commit();
    this.callbacks.onToast?.(`${layout.label} added. With a frame selected, click an upload (or drop an image) to fill it.`);
  }

  private activeFrame(): ExtraObject | null {
    const active = this.canvas?.getActiveObject() as ExtraObject | undefined;
    return active && active.frame === true ? active : null;
  }

  /** Fill a collage placeholder with an image, cover-cropped and clipped to the frame shape. */
  private async fillFrameWithImage(frame: ExtraObject, dataUrl: string, name: string): Promise<void> {
    const canvas = this.canvas;
    if (!canvas) return;
    const image = (await FabricImage.fromURL(dataUrl)) as ExtraObject & FabricImage;
    const natW = Math.max(1, image.width || 1);
    const natH = Math.max(1, image.height || 1);
    const fw = Math.max(8, frame.getScaledWidth());
    const fh = Math.max(8, frame.getScaledHeight());
    const radius = (frame as unknown as { rx?: number }).rx ?? 0;
    const scale = Math.max(fw / natW, fh / natH);
    const center = frame.getCenterPoint();
    const clip = new Rect({
      width: fw / scale,
      height: fh / scale,
      rx: radius / scale,
      ry: radius / scale,
      left: 0,
      top: 0,
      originX: 'center',
      originY: 'center',
    });
    image.set({
      left: center.x - fw / 2,
      top: center.y - fh / 2,
      scaleX: scale,
      scaleY: scale,
      angle: 0,
      originX: 'left',
      originY: 'top',
      clipPath: clip,
      ...baseObjectProps(frame.id ?? uid('obj'), name.slice(0, 60) || 'Photo', 'image'),
    });
    image.frame = false;
    image.lab = { ...DEFAULT_IMAGE_LAB };
    image.setCoords();
    const index = canvas.getObjects().indexOf(frame);
    canvas.remove(frame);
    canvas.add(image);
    canvas.moveObjectTo(image, Math.max(1, index));
    canvas.setActiveObject(image);
    canvas.requestRenderAll();
    this.emit();
    this.commit();
    this.callbacks.onToast?.('Photo placed in the frame. You can move or scale it like any other layer; Photo Lab filters still apply.');
  }

  addText(text = 'Your next big idea', options: { x?: number; y?: number; fontFamily?: string; fontSize?: number; fill?: string; width?: number; weight?: number; charSpacing?: number; lineHeight?: number; fontStyle?: 'normal' | 'italic'; textAlign?: 'left' | 'center' | 'right' } = {}): void {
    const canvas = this.canvas;
    const project = this.project;
    if (!canvas || !project) return;
    this.setTool('select');
    const brand = project.brand;
    const fontSize = clamp(safeNumber(options.fontSize, 96), 8, 600);
    const obj = new Textbox(text, {
      left: options.x ?? project.width * 0.09,
      top: options.y ?? project.height * 0.38,
      width: options.width ?? project.width * 0.82,
      fontFamily: options.fontFamily ?? brand.headingFont ?? 'Syne',
      fontSize,
      fontWeight: options.weight ?? 700,
      fill: safeColor(options.fill, '#ff6a3d'),
      textAlign: options.textAlign ?? 'left',
      lineHeight: clamp(safeNumber(options.lineHeight, 1.02), 0.6, 3),
      charSpacing: clamp(safeNumber(options.charSpacing, -10), -200, 900),
      fontStyle: options.fontStyle ?? 'normal',
      ...baseObjectProps(uid('obj'), 'Text', 'text'),
    }) as ExtraObject;
    canvas.add(obj);
    canvas.setActiveObject(obj);
    canvas.requestRenderAll();
    this.commit();
  }

  async addImageFromDataUrl(dataUrl: string, name = 'Image', options: { left?: number; top?: number; displayWidth?: number; asUpload?: boolean } = {}): Promise<void> {
    const canvas = this.canvas;
    const project = this.project;
    if (!canvas || !project) return;
    if (!dataUrl.startsWith('data:image/')) throw new Error('Only image data can be placed on the canvas.');
    if (dataUrl.length * 0.75 > MAX_IMAGE_BYTES) throw new Error('That image is larger than the 12 MB limit.');
    this.setTool('select');
    const frame = this.activeFrame();
    if (frame) {
      await this.fillFrameWithImage(frame, dataUrl, name);
      return;
    }
    const image = await FabricImage.fromURL(dataUrl);
    const naturalW = Math.max(1, image.width || 1);
    const naturalH = Math.max(1, image.height || 1);
    const maxW = options.displayWidth ?? Math.min(project.width * 0.72, 900);
    const scale = Math.min(maxW / naturalW, (project.height * 0.72) / naturalH, 1);
    const dispW = Math.max(8, naturalW * scale);
    const dispH = Math.max(8, naturalH * scale);
    image.set({
      left: options.left ?? (project.width - dispW) / 2,
      top: options.top ?? (project.height - dispH) / 2,
      scaleX: dispW / naturalW,
      scaleY: dispH / naturalH,
      ...baseObjectProps(uid('obj'), name.slice(0, 60), 'image'),
      lab: { ...DEFAULT_IMAGE_LAB },
    });
    (image as ExtraObject).lab = { ...DEFAULT_IMAGE_LAB };
    image.setCoords();
    canvas.add(image);
    canvas.setActiveObject(image);
    canvas.requestRenderAll();
    this.commit();
  }

  async registerUpload(file: File): Promise<UploadAsset> {
    if (!this.project) throw new Error('No open project.');
    if (!/^image\/(png|jpeg|webp|svg\+xml|gif)$/.test(file.type)) {
      throw new Error('Unsupported file. Use PNG, JPEG, WebP, GIF or SVG.');
    }
    if (file.size > MAX_IMAGE_BYTES) throw new Error('That image is larger than the 12 MB limit.');
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error ?? new Error('The file could not be read.'));
      reader.readAsDataURL(file);
    });
    let width = 0;
    let height = 0;
    try {
      const el = await loadImageElement(dataUrl);
      width = el.naturalWidth || 0;
      height = el.naturalHeight || 0;
    } catch {
      // SVG without intrinsic dimensions still loads in Fabric; keep 0 metadata.
    }
    const asset: UploadAsset = { id: uid('img'), name: file.name.slice(0, 100), dataUrl, width, height, size: file.size, createdAt: Date.now() };
    this.project.uploads.unshift(asset);
    this.markDirty();
    this.emit();
    this.scheduleSave(300);
    return asset;
  }

  async placeUpload(assetId: string): Promise<void> {
    const asset = this.project?.uploads.find((item) => item.id === assetId);
    if (!asset) throw new Error('That upload is no longer in this project.');
    await this.addImageFromDataUrl(asset.dataUrl, asset.name);
  }

  removeUpload(assetId: string): void {
    if (!this.project) return;
    this.project.uploads = this.project.uploads.filter((item) => item.id !== assetId);
    this.markDirty();
    this.emit();
    this.scheduleSave(300);
  }

  deleteSelection(): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (!active) return;
    if (active.type === 'activeselection') {
      const children = this.getActiveObjects();
      canvas.discardActiveObject();
      canvas.remove(...children);
    } else {
      canvas.remove(active);
      canvas.discardActiveObject();
    }
    canvas.requestRenderAll();
    this.guides = [];
    this.commit();
  }

  copySelection(): number {
    const objects = this.getActiveObjects();
    if (objects.length === 0) return 0;
    this.clipboard = objects.map((obj) => (obj as unknown as { toObject: (extra: string[]) => Record<string, unknown> }).toObject(EXTRA_PROPS));
    this.callbacks.onToast?.(`Copied ${objects.length} layer${objects.length === 1 ? '' : 's'}.`);
    return objects.length;
  }

  private async instantiateClipboard(items: Record<string, unknown>[], offset: number, rename: boolean): Promise<ExtraObject[]> {
    const canvas = this.canvas;
    if (!canvas) return [];
    const clones = (await util.enlivenObjects(items as never[])) as unknown as ExtraObject[];
    const created: ExtraObject[] = [];
    for (const clone of clones) {
      Object.assign(clone, {
        id: uid('obj'),
        name: rename ? `${clone.name || this.defaultName(clone)} copy` : clone.name || this.defaultName(clone),
        locked: false,
      });
      clone.set({ left: safeNumber(clone.left) + offset, top: safeNumber(clone.top) + offset });
      delete (clone as { group?: unknown }).group;
      this.applyLockState(clone);
      created.push(clone);
    }
    if (created.length > 0) canvas.add(...created);
    return created;
  }

  async pasteClipboard(): Promise<boolean> {
    const canvas = this.canvas;
    if (!canvas || !this.clipboard || this.clipboard.length === 0) return false;
    this.setTool('select');
    const copies = JSON.parse(JSON.stringify(this.clipboard)) as Record<string, unknown>[];
    const created = await this.instantiateClipboard(copies, 28, true);
    if (created.length === 0) return false;
    canvas.discardActiveObject();
    if (created.length === 1) canvas.setActiveObject(created[0]);
    else {
      const ActiveSelectionCtor = (await import('fabric')).ActiveSelection;
      const selection = new ActiveSelectionCtor(created, { canvas });
      canvas.setActiveObject(selection);
    }
    canvas.requestRenderAll();
    this.commit();
    return true;
  }

  async duplicateSelection(): Promise<void> {
    const objects = this.getActiveObjects();
    if (objects.length === 0) return;
    const copies = objects.map((obj) => (obj as unknown as { toObject: (extra: string[]) => Record<string, unknown> }).toObject(EXTRA_PROPS));
    const snapshot = JSON.parse(JSON.stringify(copies)) as Record<string, unknown>[];
    const created = await this.instantiateClipboard(snapshot, 24, true);
    if (created.length === 0 || !this.canvas) return;
    this.canvas.discardActiveObject();
    if (created.length === 1) this.canvas.setActiveObject(created[0]);
    else {
      const ActiveSelectionCtor = (await import('fabric')).ActiveSelection;
      const selection = new ActiveSelectionCtor(created, { canvas: this.canvas });
      this.canvas.setActiveObject(selection);
    }
    this.canvas.requestRenderAll();
    this.commit();
  }

  selectById(id: string): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const target = (canvas.getObjects() as ExtraObject[]).find((obj) => obj.id === id);
    if (!target || target.locked || target.visible === false) return;
    if (this.tool !== 'select') this.setTool('select');
    canvas.discardActiveObject();
    canvas.setActiveObject(target);
    canvas.requestRenderAll();
    this.emit();
  }

  selectAll(): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const selectable = (canvas.getObjects() as ExtraObject[]).filter((obj) => obj.id !== ARTBOARD_ID && !obj.locked && obj.visible !== false);
    if (selectable.length === 0) return;
    this.setTool('select');
    canvas.discardActiveObject();
    if (selectable.length === 1) {
      canvas.setActiveObject(selectable[0]);
    } else {
      void import('fabric').then(({ ActiveSelection }) => {
        if (!this.canvas) return;
        const selection = new ActiveSelection(selectable, { canvas: this.canvas });
        this.canvas.setActiveObject(selection);
        this.canvas.requestRenderAll();
        this.emit();
      });
    }
  }

  clearSelection(): void {
    this.canvas?.discardActiveObject();
    this.canvas?.requestRenderAll();
    this.emit();
  }

  setLayerVisible(id: string, visible: boolean): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const obj = (canvas.getObjects() as ExtraObject[]).find((item) => item.id === id);
    if (!obj) return;
    obj.set({ visible });
    if (!visible) {
      const active = this.getActiveObjects();
      if (active.includes(obj)) {
        canvas.discardActiveObject();
      }
    }
    canvas.requestRenderAll();
    this.commit();
  }

  setLayerLocked(id: string, locked: boolean): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const obj = (canvas.getObjects() as ExtraObject[]).find((item) => item.id === id);
    if (!obj) return;
    obj.locked = locked;
    this.applyLockState(obj);
    if (locked && this.getActiveObjects().includes(obj)) canvas.discardActiveObject();
    canvas.requestRenderAll();
    this.commit();
  }

  renameLayer(id: string, name: string): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const obj = (canvas.getObjects() as ExtraObject[]).find((item) => item.id === id);
    if (!obj) return;
    obj.name = name.trim().slice(0, 80) || this.defaultName(obj);
    this.commit();
  }

  private reorder(id: string, where: 'front' | 'forward' | 'backward' | 'back'): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const objects = canvas.getObjects() as ExtraObject[];
    const obj = objects.find((item) => item.id === id);
    if (!obj || obj.id === ARTBOARD_ID) return;
    const count = objects.length;
    const index = objects.indexOf(obj);
    if (where === 'front') canvas.moveObjectTo(obj, count - 1);
    else if (where === 'back') canvas.moveObjectTo(obj, 1);
    else if (where === 'forward') canvas.moveObjectTo(obj, Math.min(count - 1, index + 1));
    else canvas.moveObjectTo(obj, Math.max(1, index - 1));
    canvas.requestRenderAll();
    this.commit();
  }

  bringForward(id: string): void {
    this.reorder(id, 'forward');
  }

  sendBackward(id: string): void {
    this.reorder(id, 'backward');
  }

  bringToFront(id: string): void {
    this.reorder(id, 'front');
  }

  sendToBack(id: string): void {
    this.reorder(id, 'back');
  }

  // ------------------------------------------------------- property mutations

  setGeometry(patch: Partial<{ left: number; top: number; width: number; height: number; angle: number }>): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const active = canvas.getActiveObject() as (ExtraObject & { getObjects?: () => ExtraObject[] }) | undefined;
    if (!active || active.type === 'activeselection') return;
    const obj = active;
    if (patch.left !== undefined && Number.isFinite(patch.left)) obj.set({ left: patch.left });
    if (patch.top !== undefined && Number.isFinite(patch.top)) obj.set({ top: patch.top });
    if (patch.angle !== undefined && Number.isFinite(patch.angle)) obj.set({ angle: patch.angle });
    if (patch.width !== undefined && Number.isFinite(patch.width) && patch.width > 0) {
      if (obj instanceof Textbox) {
        obj.set({ width: Math.max(20, patch.width), scaleX: 1 });
        obj.initDimensions();
      } else if (safeNumber(obj.width) > 0) {
        obj.set({ scaleX: patch.width / safeNumber(obj.width, 1) });
      }
    }
    if (patch.height !== undefined && Number.isFinite(patch.height) && patch.height > 0) {
      if (!(obj instanceof Textbox) && safeNumber(obj.height) > 0) {
        obj.set({ scaleY: patch.height / safeNumber(obj.height, 1) });
      }
    }
    obj.setCoords();
    canvas.requestRenderAll();
    this.emit();
    this.scheduleCommit(220);
  }

  setAppearance(patch: Partial<{
    opacity: number;
    blendMode: string;
    fill: string;
    stroke: string;
    strokeWidth: number;
    rx: number;
    skewX: number;
    skewY: number;
  }>): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const active = canvas.getActiveObject() as (ExtraObject & { getObjects?: () => ExtraObject[] }) | undefined;
    if (!active || active.type === 'activeselection') return;
    const obj = active;
    if (patch.opacity !== undefined) obj.set({ opacity: clamp(patch.opacity, 0, 1) });
    if (patch.blendMode !== undefined && (BLEND_MODES as readonly string[]).includes(patch.blendMode)) {
      obj.set({ globalCompositeOperation: patch.blendMode });
    }
    if (patch.fill !== undefined && !(obj instanceof FabricImage)) obj.set({ fill: safeColor(patch.fill, '#ff6a3d') });
    if (patch.stroke !== undefined) obj.set({ stroke: patch.stroke ? safeColor(patch.stroke, '#0b0b0e') : null });
    if (patch.strokeWidth !== undefined) obj.set({ strokeWidth: clamp(patch.strokeWidth, 0, 200) });
    if (patch.rx !== undefined && obj instanceof Rect) obj.set({ rx: Math.max(0, patch.rx), ry: Math.max(0, patch.rx) });
    if (patch.skewX !== undefined) obj.set({ skewX: clamp(patch.skewX, -70, 70) });
    if (patch.skewY !== undefined) obj.set({ skewY: clamp(patch.skewY, -70, 70) });
    obj.setCoords();
    canvas.requestRenderAll();
    this.emit();
    this.scheduleCommit(220);
  }

  setTextProps(patch: Partial<TextProps>): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const active = canvas.getActiveObject() as ExtraObject | undefined;
    if (!(active instanceof Textbox)) return;
    const obj = active;
    if (patch.text !== undefined) obj.set({ text: patch.text });
    if (patch.fontFamily !== undefined) obj.set({ fontFamily: patch.fontFamily });
    if (patch.fontWeight !== undefined) obj.set({ fontWeight: patch.fontWeight });
    if (patch.fill !== undefined) obj.set({ fill: safeColor(patch.fill, '#f4efe5') });
    if (patch.textAlign !== undefined) obj.set({ textAlign: patch.textAlign });
    if (patch.lineHeight !== undefined) obj.set({ lineHeight: clamp(patch.lineHeight, 0.5, 3) });
    if (patch.italic !== undefined) obj.set({ fontStyle: patch.italic ? 'italic' : 'normal' });
    if (patch.underline !== undefined) obj.set({ underline: patch.underline });
    if (patch.fontSize !== undefined) obj.set({ fontSize: clamp(patch.fontSize, 4, 900) });
    if (patch.letterSpacing !== undefined) {
      const size = safeNumber(obj.fontSize, 32);
      obj.set({ charSpacing: clamp((patch.letterSpacing / size) * 1000, -150, 800) });
    }
    obj.initDimensions();
    obj.setCoords();
    canvas.requestRenderAll();
    this.emit();
    this.scheduleCommit(240);
  }

  setShadowProps(patch: Partial<ShadowProps>): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const active = canvas.getActiveObject() as ExtraObject | undefined;
    if (!active || active.type === 'activeselection') return;
    const current: ShadowProps = this.describeObject(active).shadow ?? { enabled: false, color: '#000000', blur: 18, offsetX: 8, offsetY: 12 };
    const next: ShadowProps = { ...current, ...patch };
    if (next.enabled) {
      active.set({
        shadow: new Shadow({
          color: hexToShadowColor(next.color),
          blur: clamp(next.blur, 0, 200),
          offsetX: clamp(next.offsetX, -200, 200),
          offsetY: clamp(next.offsetY, -200, 200),
        }),
      });
    } else {
      active.set({ shadow: null });
    }
    active.setCoords();
    canvas.requestRenderAll();
    this.emit();
    this.scheduleCommit(220);
  }

  flipSelection(axis: 'x' | 'y'): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const objects = this.getActiveObjects();
    if (objects.length === 0) return;
    for (const obj of objects) {
      if (obj.locked) continue;
      if (axis === 'x') obj.set({ flipX: !obj.flipX });
      else obj.set({ flipY: !obj.flipY });
      obj.setCoords();
    }
    canvas.requestRenderAll();
    this.commit();
  }

  nudgeSelection(dx: number, dy: number): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const active = canvas.getActiveObject() as ExtraObject | undefined;
    if (!active) return;
    if (active.locked) return;
    if (active.type === 'activeselection') {
      const children = this.getActiveObjects().filter((child) => !child.locked);
      if (children.length === 0) return;
      for (const child of children) {
        child.set({ left: safeNumber(child.left) + dx, top: safeNumber(child.top) + dy });
        child.setCoords();
      }
      (active as unknown as { setCoords?: () => void }).setCoords?.();
    } else {
      active.set({ left: safeNumber(active.left) + dx, top: safeNumber(active.top) + dy });
      active.setCoords();
    }
    canvas.requestRenderAll();
    this.emit();
    this.scheduleCommit(280);
  }

  alignSelection(mode: 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom'): void {
    const canvas = this.canvas;
    const project = this.project;
    if (!canvas || !project) return;
    const objects = this.getActiveObjects().filter((obj) => !obj.locked);
    if (objects.length === 0) return;
    for (const obj of objects) {
      obj.setCoords();
      const rect = obj.getBoundingRect();
      let dx = 0;
      let dy = 0;
      if (mode === 'left') dx = -rect.left;
      if (mode === 'hcenter') dx = project.width / 2 - (rect.left + rect.width / 2);
      if (mode === 'right') dx = project.width - (rect.left + rect.width);
      if (mode === 'top') dy = -rect.top;
      if (mode === 'vcenter') dy = project.height / 2 - (rect.top + rect.height / 2);
      if (mode === 'bottom') dy = project.height - (rect.top + rect.height);
      obj.set({ left: safeNumber(obj.left) + dx, top: safeNumber(obj.top) + dy });
      obj.setCoords();
    }
    if (objects.length > 1) canvas.discardActiveObject();
    else canvas.setActiveObject(objects[0]);
    canvas.requestRenderAll();
    this.commit();
  }

  groupSelection(): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const active = canvas.getActiveObject() as (ExtraObject & { getObjects?: () => ExtraObject[] }) | undefined;
    if (!active || active.type !== 'activeselection' || !active.getObjects) return;
    const objects = active.getObjects().filter((obj) => !obj.locked);
    if (objects.length < 2) return;
    void (async () => {
      if (!this.canvas) return;
      try {
        const { Group } = await import('fabric');
        this.canvas.discardActiveObject();
        const group = new Group(objects, {
          ...baseObjectProps(uid('obj'), 'Group', 'group'),
        }) as ExtraObject;
        Object.assign(group, { id: uid('obj'), name: 'Group', kind: 'group', locked: false });
        this.canvas.add(group);
        this.canvas.setActiveObject(group);
        this.canvas.requestRenderAll();
        this.commit();
      } catch (error) {
        console.error('[Myriad] Grouping failed', error);
        this.callbacks.onToast?.('Those layers could not be grouped.', 'error');
      }
    })();
  }

  ungroupSelection(): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const active = canvas.getActiveObject() as (ExtraObject & { removeAll?: () => ExtraObject[] }) | undefined;
    if (!active || active.type !== 'group' || typeof active.removeAll !== 'function') return;
    try {
      const children = active.removeAll();
      canvas.remove(active);
      for (const child of children) {
        Object.assign(child, { id: uid('obj'), locked: false, kind: child.kind ?? (child instanceof Textbox ? 'text' : child instanceof FabricImage ? 'image' : 'shape') });
        this.applyLockState(child);
      }
      if (children.length > 0) canvas.add(...children);
      canvas.discardActiveObject();
      if (children.length === 1) canvas.setActiveObject(children[0]);
      else if (children.length > 1) {
        void import('fabric').then(({ ActiveSelection }) => {
          if (!this.canvas) return;
          this.canvas.setActiveObject(new ActiveSelection(children, { canvas: this.canvas }));
          this.canvas.requestRenderAll();
          this.emit();
        });
      }
      canvas.requestRenderAll();
      this.commit();
    } catch (error) {
      console.error('[Myriad] Ungroup failed', error);
      this.callbacks.onToast?.('That group could not be ungrouped.', 'error');
    }
  }

  // ---------------------------------------------------------------- image lab

  private applyImageLab(image: ExtraObject & FabricImage, lab: ImageLab): void {
    const next: NonNullable<FabricImage['filters']> = [];
    const brightness = clamp((lab.brightness + lab.exposure) / 100, -1, 1);
    if (Math.abs(brightness) > 0.001) next.push(new filters.Brightness({ brightness }));
    if (Math.abs(lab.contrast) > 0.5) next.push(new filters.Contrast({ contrast: clamp(lab.contrast / 100, -1, 1) }));
    if (Math.abs(lab.saturation) > 0.5) next.push(new filters.Saturation({ saturation: clamp(lab.saturation / 100, -1, 1) }));
    if (Math.abs(lab.hue) > 0.5) next.push(new filters.HueRotation({ rotation: clamp(lab.hue / 180, -1, 1) }));
    // Colour temperature: tint cool blue or warm amber over the image, proportional to the slider.
    if (Math.abs(lab.temperature) > 0.5) {
      const warm = lab.temperature > 0;
      next.push(
        new filters.BlendColor({
          color: warm ? '#ff9a3d' : '#3d8bff',
          mode: 'tint',
          alpha: clamp((Math.abs(lab.temperature) / 100) * 0.55, 0, 0.55),
        }),
      );
    }
    if (Math.abs(lab.gamma - 1) > 0.005) {
      const g = clamp(lab.gamma, 0.2, 2.2);
      next.push(new filters.Gamma({ gamma: [g, g, g] }));
    }
    if (lab.sharpen > 0.5) {
      const a = clamp(lab.sharpen / 100, 0, 1) * 0.8;
      next.push(new filters.Convolute({ matrix: [0, -a, 0, -a, 1 + 4 * a, -a, 0, -a, 0] }));
    }
    if (lab.blur > 0.005) next.push(new filters.Blur({ blur: clamp(lab.blur, 0, 1) }));
    if (lab.noise > 0.5) next.push(new filters.Noise({ noise: clamp(lab.noise * 5, 0, 1000) }));
    if (lab.pixelate >= 2) next.push(new filters.Pixelate({ blocksize: clamp(Math.round(lab.pixelate), 2, 80) }));
    image.filters = next;
    image.applyFilters();
    image.set('dirty', true);
  }

  setImageLab(patch: Partial<ImageLab>): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const active = canvas.getActiveObject() as (ExtraObject & FabricImage) | undefined;
    if (!active || !(active instanceof FabricImage)) return;
    const lab = clampLab(active.lab, patch);
    active.lab = lab;
    this.applyImageLab(active, lab);
    canvas.requestRenderAll();
    this.emit();
    this.scheduleCommit(280);
  }

  resetImageLab(): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const active = canvas.getActiveObject() as (ExtraObject & FabricImage) | undefined;
    if (!active || !(active instanceof FabricImage)) return;
    active.lab = { ...DEFAULT_IMAGE_LAB };
    active.filters = [];
    active.applyFilters();
    canvas.requestRenderAll();
    this.emit();
    this.commit();
  }

  // ------------------------------------------------------- pixel operations

  /** Run a destructive-but-undoable pixel job on the selected image, keeping its transform and filters. */
  private async runPixelJob(run: (image: RGBAImage) => string | null): Promise<boolean> {
    const active = this.requireActiveImage();
    const { naturalW, naturalH } = this.imageSourceSize(active);
    // Very large photos are processed at a capped working size so the browser tab stays responsive.
    const maxEdge = 4096;
    const shrink = Math.min(1, maxEdge / Math.max(naturalW, naturalH));
    const workW = Math.max(1, Math.round(naturalW * shrink));
    const workH = Math.max(1, Math.round(naturalH * shrink));
    const source = active.getElement() as HTMLImageElement | HTMLCanvasElement;
    const off = document.createElement('canvas');
    off.width = workW;
    off.height = workH;
    const ctx = off.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('Your browser could not prepare this image for editing.');
    ctx.drawImage(source, 0, 0, workW, workH);
    let imageData: ImageData;
    try {
      imageData = ctx.getImageData(0, 0, workW, workH);
    } catch {
      throw new Error('This image cannot be pixel-edited because it blocks canvas access.');
    }
    const outcome = run({ data: imageData.data, width: workW, height: workH });
    if (outcome === null) return false;
    ctx.putImageData(imageData, 0, 0);
    const target = await this.replaceImageSource(active, off.toDataURL('image/png'), workW, workH);
    const lab: ImageLab = { ...DEFAULT_IMAGE_LAB, ...(target.lab ?? {}) };
    this.applyImageLab(target, lab);
    this.canvas?.requestRenderAll();
    return true;
  }

  /** Auto-enhance the selected image: stretch levels and lift muted colour. Undo restores the original. */
  async autoEnhance(): Promise<{ low: number; high: number; changed: boolean }> {
    let levels = { low: 0, high: 255, changed: false };
    await this.runPixelJob((image) => {
      const result = autoEnhancePixels(image);
      levels = { low: result.low, high: result.high, changed: result.changed };
      return result.changed ? 'changed' : null;
    });
    if (levels.changed) {
      this.callbacks.onToast?.(`Auto enhance stretched levels ${levels.low}–${levels.high} to the full range. Undo restores the original.`);
    } else {
      this.callbacks.onToast?.('Auto enhance found nothing to fix — the tones already span the full range.');
    }
    return levels;
  }

  /**
   * Remove a plain background from the selected image by flood-filling from the border.
   * Best on solid or gently varying backgrounds; complex scenes keep more of the photo.
   */
  async removeBackground(options: { tolerance?: number; feather?: number } = {}): Promise<{ removed: number; total: number; skipped: boolean }> {
    const tolerance = clamp(safeNumber(options.tolerance, 28), 0, 100);
    const feather = clamp(safeNumber(options.feather, 1), 0, 6);
    let stats = { removed: 0, total: 0, skipped: false };
    let prepared = false;
    await this.runPixelJob((image) => {
      prepared = true;
      stats = removeBackgroundPixels(image, { tolerance, feather });
      return stats.removed > 0 ? 'changed' : null;
    });
    if (!prepared) throw new Error('Select an image layer first.');
    if (stats.skipped) {
      this.callbacks.onToast?.('Background removal would have erased almost the whole image, so nothing changed. Try a lower tolerance.', 'error');
    } else if (stats.removed === 0) {
      this.callbacks.onToast?.('Nothing matched the border colour. Try a higher tolerance or a photo with a plainer background.', 'error');
    } else {
      this.callbacks.onToast?.(`Background removed from ${Math.round((stats.removed / Math.max(1, stats.total)) * 100)}% of the image. Undo restores the original.`);
    }
    return stats;
  }

  /** Swap an image's pixels for a new data URL of the same pixel dimensions, keeping every transform. */
  private async replaceImageSource(old: ExtraObject & FabricImage, dataUrl: string, pixelW: number, pixelH: number): Promise<ExtraObject & FabricImage> {
    const canvas = this.canvas;
    if (!canvas) throw new Error('No design is open.');
    const replacement = (await FabricImage.fromURL(dataUrl)) as ExtraObject & FabricImage;
    const newW = Math.max(1, replacement.width || pixelW);
    const newH = Math.max(1, replacement.height || pixelH);
    const lab: ImageLab = { ...DEFAULT_IMAGE_LAB, ...(old.lab ?? {}) };
    const id = old.id ?? uid('obj');
    const name = old.name || 'Image';
    const oldClip = old.clipPath as FabricObject | undefined;
    replacement.set({
      left: old.left,
      top: old.top,
      scaleX: old.getScaledWidth() / newW,
      scaleY: old.getScaledHeight() / newH,
      angle: old.angle,
      flipX: old.flipX,
      flipY: old.flipY,
      opacity: old.opacity,
      shadow: old.shadow,
      skewX: old.skewX,
      skewY: old.skewY,
      originX: old.originX,
      originY: old.originY,
      ...baseObjectProps(id, name, 'image'),
      frame: old.frame === true,
    });
    // Collage frame fills use a rounded clip sized in source pixels; rescale it alongside the image.
    if (oldClip && typeof oldClip.clone === 'function') {
      const cloned = await oldClip.clone();
      cloned.set({ scaleX: (oldClip.scaleX ?? 1) * (oldW(old) / newW), scaleY: (oldClip.scaleY ?? 1) * (oldH(old) / newH) });
      replacement.clipPath = cloned;
    }
    Object.assign(replacement, { id, name, kind: 'image', locked: false, lab });
    replacement.setCoords();
    const index = canvas.getObjects().indexOf(old);
    const wasActive = canvas.getActiveObject() === old;
    canvas.remove(old);
    canvas.add(replacement);
    canvas.moveObjectTo(replacement, Math.max(1, index));
    if (wasActive) canvas.setActiveObject(replacement);
    this.emit();
    this.commit();
    return replacement;
  }

  async trimImage(pct: { left: number; right: number; top: number; bottom: number }): Promise<void> {
    const active = this.requireActiveImage();
    const left = clamp(safeNumber(pct.left), 0, 45);
    const right = clamp(safeNumber(pct.right), 0, 45);
    const top = clamp(safeNumber(pct.top), 0, 45);
    const bottom = clamp(safeNumber(pct.bottom), 0, 45);
    if (left + right >= 92 || top + bottom >= 92) throw new Error('Trim percentages leave too little of the image.');
    if (left + right + top + bottom < 0.1) return;
    const { naturalW, naturalH } = this.imageSourceSize(active);
    const sx = Math.round((naturalW * left) / 100);
    const sy = Math.round((naturalH * top) / 100);
    const cw = Math.max(1, Math.round(naturalW * (1 - (left + right) / 100)));
    const ch = Math.max(1, Math.round(naturalH * (1 - (top + bottom) / 100)));
    await this.replaceImageWithRegion(active, sx, sy, cw, ch);
  }

  /** Crop the selected image to a sub-rectangle expressed as fractions (0–1) of its current pixels. */
  async cropImageFrac(rect: { x: number; y: number; width: number; height: number }): Promise<void> {
    const active = this.requireActiveImage();
    const { naturalW, naturalH } = this.imageSourceSize(active);
    const x = clamp(safeNumber(rect.x, 0), 0, 1);
    const y = clamp(safeNumber(rect.y, 0), 0, 1);
    const w = clamp(safeNumber(rect.width, 1), 0.02, 1 - x);
    const h = clamp(safeNumber(rect.height, 1), 0.02, 1 - y);
    const sx = Math.round(naturalW * x);
    const sy = Math.round(naturalH * y);
    const cw = Math.max(1, Math.round(naturalW * w));
    const ch = Math.max(1, Math.round(naturalH * h));
    if (cw >= naturalW - 1 && ch >= naturalH - 1) return;
    await this.replaceImageWithRegion(active, sx, sy, Math.min(cw, naturalW - sx), Math.min(ch, naturalH - sy));
  }

  /** Data URL of the selected image layer's current pixels, for previews and the crop dialog. */
  getSelectedImageDataUrl(): string | null {
    const canvas = this.canvas;
    const active = canvas?.getActiveObject() as (ExtraObject & FabricImage) | undefined;
    if (!active || !(active instanceof FabricImage)) return null;
    try {
      const el = active.getElement() as HTMLImageElement | HTMLCanvasElement;
      if (el instanceof HTMLCanvasElement) return el.toDataURL('image/png');
      return el.currentSrc || el.src || null;
    } catch {
      return null;
    }
  }

  private requireActiveImage(): ExtraObject & FabricImage {
    const active = this.canvas?.getActiveObject() as (ExtraObject & FabricImage) | undefined;
    if (!active || !(active instanceof FabricImage)) throw new Error('Select an image layer first.');
    return active;
  }

  private imageSourceSize(image: ExtraObject & FabricImage): { naturalW: number; naturalH: number } {
    const source = image.getElement() as HTMLImageElement | HTMLCanvasElement;
    const naturalW = 'naturalWidth' in source ? source.naturalWidth || source.width : source.width;
    const naturalH = 'naturalHeight' in source ? source.naturalHeight || source.height : source.height;
    return { naturalW: Math.max(1, naturalW), naturalH: Math.max(1, naturalH) };
  }

  /** Replace an image with the sx/sy/cw/ch pixel region of its source, keeping transform, flip, shadow and filters. */
  private async replaceImageWithRegion(old: ExtraObject & FabricImage, sx: number, sy: number, cw: number, ch: number): Promise<void> {
    const canvas = this.canvas;
    if (!canvas) return;
    const { naturalW, naturalH } = this.imageSourceSize(old);
    if (cw < 4 || ch < 4) throw new Error('The cropped area is too small.');
    if (cw >= naturalW && ch >= naturalH && sx <= 0 && sy <= 0) return;
    const source = old.getElement() as HTMLImageElement | HTMLCanvasElement;
    const off = document.createElement('canvas');
    off.width = cw;
    off.height = ch;
    const ctx = off.getContext('2d');
    if (!ctx) throw new Error('Your browser could not prepare the cropped image.');
    ctx.drawImage(source, sx, sy, cw, ch, 0, 0, cw, ch);
    const dataUrl = off.toDataURL('image/png');
    const oldDisplayW = old.getScaledWidth();
    const oldDisplayH = old.getScaledHeight();
    const leftFrac = sx / naturalW;
    const topFrac = sy / naturalH;
    const replacement = (await FabricImage.fromURL(dataUrl)) as ExtraObject & FabricImage;
    const lab: ImageLab = { ...DEFAULT_IMAGE_LAB, ...(old.lab ?? {}) };
    const id = old.id ?? uid('obj');
    const name = old.name || 'Image';
    replacement.set({
      left: safeNumber(old.left) + (old.flipX ? -1 : 1) * oldDisplayW * leftFrac,
      top: safeNumber(old.top) + (old.flipY ? -1 : 1) * oldDisplayH * topFrac,
      scaleX: (oldDisplayW * (cw / naturalW)) / cw,
      scaleY: (oldDisplayH * (ch / naturalH)) / ch,
      angle: old.angle,
      flipX: old.flipX,
      flipY: old.flipY,
      opacity: old.opacity,
      shadow: old.shadow,
      skewX: old.skewX,
      skewY: old.skewY,
      ...baseObjectProps(id, name, 'image'),
    });
    Object.assign(replacement, { id, name, kind: 'image', locked: false, lab });
    this.applyImageLab(replacement, lab);
    replacement.setCoords();
    const index = canvas.getObjects().indexOf(old);
    const wasActive = canvas.getActiveObject() === old;
    canvas.remove(old);
    canvas.add(replacement);
    canvas.moveObjectTo(replacement, Math.max(1, index));
    if (wasActive) canvas.setActiveObject(replacement);
    canvas.requestRenderAll();
    this.emit();
    this.commit();
  }

  // ------------------------------------------------------------------ exports

  private withExportStage<T>(run: () => T): T {
    const canvas = this.canvas;
    const project = this.project;
    if (!canvas || !project) throw new Error('No design is open.');
    const prevW = canvas.getWidth();
    const prevH = canvas.getHeight();
    const prevVpt = [...canvas.viewportTransform] as Matrix6;
    const prevGrid = this.showGrid;
    this.showGrid = false;
    canvas.setViewportTransform([1, 0, 0, 1, 0, 0]);
    canvas.setDimensions({ width: project.width, height: project.height });
    canvas.renderAll();
    try {
      return run();
    } finally {
      this.showGrid = prevGrid;
      canvas.setDimensions({ width: prevW, height: prevH });
      canvas.setViewportTransform(prevVpt);
      canvas.requestRenderAll();
    }
  }

  previewImage(maxDim = 900): string {
    this.flushPending();
    const project = this.project;
    if (!project) return '';
    const scale = Math.min(1, maxDim / Math.max(project.width, project.height));
    return this.withExportStage(() => this.canvas!.toDataURL({ format: 'png', multiplier: Math.max(0.05, scale), quality: 1 }));
  }

  exportRaster(format: 'png' | 'jpeg' | 'webp', multiplier = 1, quality = 0.92): string {
    if (!this.project) throw new Error('No design is open.');
    this.flushPending();
    const project = this.project;
    const mime = format === 'jpeg' ? 'jpeg' : format;
    const dataUrl = this.withExportStage(() =>
      this.canvas!.toDataURL({ format: mime, multiplier: clamp(multiplier, 0.25, 4), quality: clamp(quality, 0.1, 1) }),
    );
    const ext = format === 'jpeg' ? 'jpg' : format;
    const filename = `${sanitizeFilename(project.name)}.${ext}`;
    downloadDataUrl(dataUrl, filename);
    return filename;
  }

  exportSvg(): string {
    if (!this.project) throw new Error('No design is open.');
    this.flushPending();
    const project = this.project;
    const svg = this.withExportStage(() =>
      this.canvas!.toSVG({
        width: String(project.width),
        height: String(project.height),
        viewBox: { x: 0, y: 0, width: project.width, height: project.height },
      }),
    );
    const filename = `${sanitizeFilename(project.name)}.svg`;
    downloadText(`<?xml version="1.0" encoding="UTF-8"?>\n${svg}`, filename, 'image/svg+xml');
    return filename;
  }

  exportPdf(multiplier = 2): string {
    if (!this.project) throw new Error('No design is open.');
    this.flushPending();
    const project = this.project;
    const png = this.withExportStage(() => this.canvas!.toDataURL({ format: 'png', multiplier: clamp(multiplier, 1, 3), quality: 1 }));
    const pdf = new jsPDF({
      orientation: project.width >= project.height ? 'landscape' : 'portrait',
      unit: 'px',
      format: [project.width, project.height],
      compress: true,
      hotfixes: ['px_scaling'],
    });
    pdf.addImage(png, 'PNG', 0, 0, project.width, project.height, undefined, 'FAST');
    const filename = `${sanitizeFilename(project.name)}.pdf`;
    pdf.save(filename);
    return filename;
  }

  /**
   * Export every page as a separate raster file. Pages are rendered in order and the
   * project returns to the page that was open before the batch started.
   */
  async exportAllPages(format: 'png' | 'jpeg' | 'webp', multiplier = 1, quality = 0.92): Promise<string[]> {
    if (!this.project || !this.canvas) throw new Error('No design is open.');
    this.flushPending();
    const project = this.project;
    const homePageId = project.activePageId;
    const pages = [...project.pages];
    const ext = format === 'jpeg' ? 'jpg' : format;
    const files: string[] = [];
    try {
      for (let index = 0; index < pages.length; index += 1) {
        const page = pages[index];
        if (this.project && this.project.activePageId !== page.id) await this.switchPage(page.id);
        const dataUrl = this.withExportStage(() =>
          this.canvas!.toDataURL({ format, multiplier: clamp(multiplier, 0.25, 4), quality: clamp(quality, 0.1, 1) }),
        );
        const filename = `${sanitizeFilename(project.name)}-p${String(index + 1).padStart(2, '0')}-${sanitizeFilename(page.name || 'page')}.${ext}`;
        downloadDataUrl(dataUrl, filename);
        files.push(filename);
        if (index < pages.length - 1) await new Promise<void>((resolve) => window.setTimeout(resolve, 320));
      }
    } finally {
      if (this.project && this.project.activePageId !== homePageId) {
        await this.switchPage(homePageId).catch(() => undefined);
      }
    }
    return files;
  }

  /**
   * Export the project as one animated GIF: the pages play in order, each shown for `delayMs`.
   * Frames are rendered without grid or selection handles, at most GIF_MAX_EDGE pixels on the long edge,
   * and the page that was open before the export is restored afterwards.
   */
  async exportGif(options: { delayMs?: number; scale?: number } = {}): Promise<{ filename: string; frames: number; width: number; height: number; bytes: number }> {
    if (!this.project || !this.canvas) throw new Error('No design is open.');
    this.flushPending();
    const canvas = this.canvas;
    const project = this.project;
    const homePageId = project.activePageId;
    const pages = [...project.pages];
    const delayMs = clamp(safeNumber(options.delayMs, 500), GIF_MIN_DELAY, GIF_MAX_DELAY);
    const fit = Math.min(1, GIF_MAX_EDGE / Math.max(project.width, project.height));
    const multiplier = Math.max(0.02, fit * clamp(safeNumber(options.scale, 1), 0.25, 1));
    const frames: GifFrame[] = [];
    let frameW = 1;
    let frameH = 1;
    try {
      for (const page of pages) {
        if (this.project && this.project.activePageId !== page.id) await this.switchPage(page.id);
        const frame = this.withExportStage(() => {
          const rendered = canvas.toCanvasElement(multiplier);
          const ctx = rendered.getContext('2d');
          if (!ctx) throw new Error('Your browser could not prepare a frame for the GIF.');
          frameW = rendered.width;
          frameH = rendered.height;
          const pixels = ctx.getImageData(0, 0, rendered.width, rendered.height);
          return { data: pixels.data, width: rendered.width, height: rendered.height };
        });
        frames.push(frame);
      }
    } finally {
      if (this.project && this.project.activePageId !== homePageId) {
        await this.switchPage(homePageId).catch(() => undefined);
      }
    }
    const bytes = encodeGif(frames, { delayMs, repeat: frames.length > 1 ? 0 : -1 });
    const filename = `${sanitizeFilename(project.name)}.gif`;
    downloadBlob(new Blob([bytes.slice().buffer as ArrayBuffer], { type: 'image/gif' }), filename);
    return { filename, frames: frames.length, width: frameW, height: frameH, bytes: bytes.length };
  }

  async exportProjectJson(): Promise<string> {
    if (!this.project) throw new Error('No design is open.');
    await this.saveNow(true);
    const project = this.project;
    const filename = `${sanitizeFilename(project.name)}.myriad.json`;
    downloadText(JSON.stringify(project, null, 2), filename, 'application/json');
    return filename;
  }

  async importProjectJson(text: string): Promise<{ warnings: string[] }> {
    let parsed: unknown;
    try {
      parsed = JSON.parse(text) as unknown;
    } catch {
      throw new Error('That file is not valid JSON.');
    }
    const normalized = normalizeImportedProject(parsed);
    if (!normalized) throw new Error('That JSON is not a MYRIAD PIXELFORGE project (missing valid canvas size or pages).');
    await this.initProject(normalized.project);
    await this.saveNow(true);
    return { warnings: normalized.warnings };
  }
}

function canvaRequestRender(canvas: Canvas): void {
  canvas.requestRenderAll();
}

export type { SaveState };
