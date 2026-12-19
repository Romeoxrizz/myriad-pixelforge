export interface CollageFrame {
  /** Fractions of the artboard, 0–1. */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CollageLayout {
  id: string;
  label: string;
  /** How many photos fit in the grid. */
  count: number;
  frames: CollageFrame[];
}

/**
 * Original photo-grid layouts. Frames are stored as fractions of the artboard so the
 * same layout works for every format, from Instagram stories to A4 posters.
 */
export const COLLAGE_LAYOUTS: CollageLayout[] = [
  {
    id: 'duo',
    label: 'Two columns',
    count: 2,
    frames: [
      { x: 0.06, y: 0.08, w: 0.425, h: 0.84 },
      { x: 0.515, y: 0.08, w: 0.425, h: 0.84 },
    ],
  },
  {
    id: 'stack',
    label: 'Two rows',
    count: 2,
    frames: [
      { x: 0.08, y: 0.06, w: 0.84, h: 0.425 },
      { x: 0.08, y: 0.515, w: 0.84, h: 0.425 },
    ],
  },
  {
    id: 'hero-left',
    label: 'Feature + 2',
    count: 3,
    frames: [
      { x: 0.05, y: 0.07, w: 0.56, h: 0.86 },
      { x: 0.635, y: 0.07, w: 0.315, h: 0.413 },
      { x: 0.635, y: 0.517, w: 0.315, h: 0.413 },
    ],
  },
  {
    id: 'hero-top',
    label: 'Wide + 3',
    count: 4,
    frames: [
      { x: 0.05, y: 0.06, w: 0.9, h: 0.5 },
      { x: 0.05, y: 0.59, w: 0.286, h: 0.35 },
      { x: 0.357, y: 0.59, w: 0.286, h: 0.35 },
      { x: 0.664, y: 0.59, w: 0.286, h: 0.35 },
    ],
  },
  {
    id: 'quad',
    label: '2 × 2 grid',
    count: 4,
    frames: [
      { x: 0.05, y: 0.06, w: 0.435, h: 0.425 },
      { x: 0.515, y: 0.06, w: 0.435, h: 0.425 },
      { x: 0.05, y: 0.515, w: 0.435, h: 0.425 },
      { x: 0.515, y: 0.515, w: 0.435, h: 0.425 },
    ],
  },
  {
    id: 'three',
    label: 'Three columns',
    count: 3,
    frames: [
      { x: 0.05, y: 0.08, w: 0.29, h: 0.84 },
      { x: 0.355, y: 0.08, w: 0.29, h: 0.84 },
      { x: 0.66, y: 0.08, w: 0.29, h: 0.84 },
    ],
  },
  {
    id: 'mosaic',
    label: 'Mosaic',
    count: 4,
    frames: [
      { x: 0.05, y: 0.06, w: 0.46, h: 0.88 },
      { x: 0.535, y: 0.06, w: 0.415, h: 0.425 },
      { x: 0.535, y: 0.51, w: 0.2, h: 0.43 },
      { x: 0.755, y: 0.51, w: 0.195, h: 0.43 },
    ],
  },
  {
    id: 'strip',
    label: 'Photo strip',
    count: 4,
    frames: [
      { x: 0.05, y: 0.14, w: 0.1875, h: 0.72 },
      { x: 0.2875, y: 0.14, w: 0.1875, h: 0.72 },
      { x: 0.525, y: 0.14, w: 0.1875, h: 0.72 },
      { x: 0.7625, y: 0.14, w: 0.1875, h: 0.72 },
    ],
  },
];

export function findCollageLayout(id: string): CollageLayout | undefined {
  return COLLAGE_LAYOUTS.find((layout) => layout.id === id);
}
