export type Tool = 'select' | 'hand' | 'rect' | 'ellipse' | 'line' | 'brush';

export interface BrandKit {
  name: string;
  colors: string[];
  headingFont: string;
  bodyFont: string;
}

export interface PageData {
  id: string;
  name: string;
  /** Fabric.js canvas JSON. `null` means a blank page with only the artboard background. */
  json: Record<string, unknown> | null;
}

export interface UploadAsset {
  id: string;
  name: string;
  dataUrl: string;
  width: number;
  height: number;
  size: number;
  createdAt: number;
}

export interface MyriadProject {
  version: 1;
  id: string;
  name: string;
  width: number;
  height: number;
  background: string;
  activePageId: string;
  pages: PageData[];
  uploads: UploadAsset[];
  brand: BrandKit;
  createdAt: number;
  updatedAt: number;
}

export interface ImageLab {
  brightness: number;
  contrast: number;
  saturation: number;
  hue: number;
  exposure: number;
  blur: number;
  noise: number;
  pixelate: number;
  /** Colour temperature: negative cools towards blue, positive warms towards amber (-100 to 100). */
  temperature: number;
  /** Midtone gamma: 1 is neutral, below 1 brightens midtones, above 1 deepens them (0.2 to 2.2). */
  gamma: number;
  /** Unsharp-mask style detail boost (0 to 100). */
  sharpen: number;
}

export const DEFAULT_IMAGE_LAB: ImageLab = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  hue: 0,
  exposure: 0,
  blur: 0,
  noise: 0,
  pixelate: 0,
  temperature: 0,
  gamma: 1,
  sharpen: 0,
};

export interface LayerInfo {
  id: string;
  name: string;
  type: string;
  visible: boolean;
  locked: boolean;
  selected: boolean;
  isGroup?: boolean;
}

export interface Guide {
  axis: 'x' | 'y';
  value: number;
}

export interface TextProps {
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: number | string;
  textAlign: 'left' | 'center' | 'right' | 'justify';
  lineHeight: number;
  letterSpacing: number;
  italic: boolean;
  underline: boolean;
  fill: string;
}

export interface ShadowProps {
  enabled: boolean;
  color: string;
  blur: number;
  offsetX: number;
  offsetY: number;
}

export interface SelectedProps {
  id: string;
  type: string;
  kind: 'text' | 'image' | 'shape' | 'group' | 'drawing';
  name: string;
  left: number;
  top: number;
  width: number;
  height: number;
  angle: number;
  opacity: number;
  blendMode: string;
  fill: string;
  stroke: string;
  strokeWidth: number;
  rx: number;
  skewX: number;
  skewY: number;
  flipX: boolean;
  flipY: boolean;
  visible: boolean;
  locked: boolean;
  text?: TextProps;
  shadow?: ShadowProps;
  lab?: ImageLab;
  crop?: { left: number; right: number; top: number; bottom: number };
  customArrow?: boolean;
}

export type SaveState = 'saved' | 'dirty' | 'saving';

export interface EditorSnapshot {
  ready: boolean;
  projectId: string;
  name: string;
  width: number;
  height: number;
  pages: { id: string; name: string }[];
  activePageId: string;
  uploads: UploadAsset[];
  layers: LayerInfo[];
  selectedIds: string[];
  selectedCount: number;
  active: SelectedProps | null;
  viewport: { zoom: number; tx: number; ty: number };
  canUndo: boolean;
  canRedo: boolean;
  guides: Guide[];
  background: string;
  gridSize: number;
  showGrid: boolean;
  snapToGrid: boolean;
  showGuides: boolean;
  tool: Tool;
  brush: { color: string; size: number; opacity: number };
  brand: BrandKit;
  saveState: SaveState;
}

export interface ProjectSummary {
  id: string;
  name: string;
  width: number;
  height: number;
  updatedAt: number;
  createdAt: number;
  pageCount: number;
  accent: string;
  hasUploads: boolean;
}

export const ARTBOARD_ID = '__artboard_bg__';
export const PROJECT_VERSION = 1 as const;
