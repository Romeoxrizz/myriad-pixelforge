export interface SizePreset {
  id: string;
  label: string;
  width: number;
  height: number;
  category: 'Social' | 'Video' | 'Print' | 'Web' | 'Other';
}

export const SIZE_PRESETS: SizePreset[] = [
  { id: 'ig-post', label: 'Instagram post', width: 1080, height: 1080, category: 'Social' },
  { id: 'ig-story', label: 'Instagram story', width: 1080, height: 1920, category: 'Social' },
  { id: 'x-post', label: 'X / Twitter post', width: 1600, height: 900, category: 'Social' },
  { id: 'linkedin-post', label: 'LinkedIn post', width: 1200, height: 627, category: 'Social' },
  { id: 'yt-thumb', label: 'YouTube thumbnail', width: 1280, height: 720, category: 'Video' },
  { id: 'yt-banner', label: 'YouTube banner', width: 2560, height: 1440, category: 'Video' },
  { id: 'presentation', label: 'Presentation 16:9', width: 1920, height: 1080, category: 'Other' },
  { id: 'poster', label: 'Poster', width: 1080, height: 1350, category: 'Print' },
  { id: 'flyer', label: 'Flyer', width: 1080, height: 1350, category: 'Print' },
  { id: 'a4', label: 'A4 document', width: 1240, height: 1754, category: 'Print' },
  { id: 'business-card', label: 'Business card', width: 1050, height: 600, category: 'Print' },
  { id: 'logo', label: 'Logo square', width: 1080, height: 1080, category: 'Other' },
  { id: 'web-banner', label: 'Website banner', width: 1920, height: 720, category: 'Web' },
  { id: 'web-hero', label: 'Website hero', width: 1440, height: 900, category: 'Web' },
  { id: 'square', label: 'Square', width: 1080, height: 1080, category: 'Other' },
  { id: 'custom', label: 'Custom size', width: 1200, height: 800, category: 'Other' },
];

export interface FontOption {
  family: string;
  label: string;
  vibe: string;
}

export const FONT_OPTIONS: FontOption[] = [
  { family: 'Syne', label: 'Syne', vibe: 'Bold geometric display' },
  { family: 'Manrope', label: 'Manrope', vibe: 'Clean modern sans' },
  { family: 'Space Grotesk', label: 'Space Grotesk', vibe: 'Technical sans' },
  { family: 'Playfair Display', label: 'Playfair Display', vibe: 'Editorial serif' },
  { family: 'Cormorant Garamond', label: 'Cormorant Garamond', vibe: 'Elegant serif' },
  { family: 'Archivo Black', label: 'Archivo Black', vibe: 'Heavy poster sans' },
  { family: 'Bebas Neue', label: 'Bebas Neue', vibe: 'Condensed caps' },
  { family: 'DM Mono', label: 'DM Mono', vibe: 'Monospace detail' },
];

export const FONT_FAMILIES = FONT_OPTIONS.map((f) => f.family);

export const SWATCHES: { name: string; value: string }[] = [
  { name: 'Forge Ink', value: '#0b0b0e' },
  { name: 'Bone', value: '#f4efe5' },
  { name: 'Ember', value: '#ff6a3d' },
  { name: 'Volt', value: '#d7ff4f' },
  { name: 'Signal Blue', value: '#4d7cff' },
  { name: 'Cobalt', value: '#1637d8' },
  { name: 'Aubergine', value: '#3b1d5a' },
  { name: 'Blush', value: '#f6c9c0' },
  { name: 'Sand', value: '#d9b88f' },
  { name: 'Forest', value: '#143d2b' },
  { name: 'Tomato', value: '#e8442e' },
  { name: 'Sky', value: '#bfe3ff' },
  { name: 'Gold', value: '#e7b44a' },
  { name: 'White', value: '#ffffff' },
];

export const FILL_SWATCHES = [
  '#0b0b0e',
  '#f4efe5',
  '#ff6a3d',
  '#d7ff4f',
  '#4d7cff',
  '#1637d8',
  '#3b1d5a',
  '#f6c9c0',
  '#d9b88f',
  '#143d2b',
  '#e8442e',
  '#e7b44a',
];

export interface BackgroundPreset {
  id: string;
  label: string;
  /** Value saved on the project: a hex colour, a CSS linear-gradient, or `pattern:<kind>`. */
  fill: string;
  group?: 'solid' | 'gradient' | 'pattern';
  /** Optional CSS preview for the tile swatch (used by patterns and gradients). */
  preview?: string;
}

/** CSS approximations of the engine-drawn pattern tiles, for the swatch previews only. */
const PATTERN_PREVIEWS: Record<string, string> = {
  dots: 'radial-gradient(circle at 50% 50%, rgba(11, 11, 14, 0.28) 0 2px, transparent 2.5px) 0 0 / 14px 14px, #f4efe5',
  grid: 'linear-gradient(rgba(11, 11, 14, 0.16) 1px, transparent 1px) 0 0 / 16px 16px, linear-gradient(90deg, rgba(11, 11, 14, 0.16) 1px, transparent 1px) 0 0 / 16px 16px, #f4efe5',
  stripes: 'repeating-linear-gradient(135deg, rgba(255, 106, 61, 0.34) 0 5px, transparent 5px 13px), #f4efe5',
  checks: 'repeating-conic-gradient(rgba(255, 106, 61, 0.42) 0 25%, rgba(255, 106, 61, 0.16) 0 50%) 0 0 / 18px 18px, #f4efe5',
  rings: 'radial-gradient(circle at 50% 50%, transparent 0 5px, rgba(77, 124, 255, 0.4) 5.5px 7.5px, transparent 8px) 0 0 / 18px 18px, #f4efe5',
  confetti: 'radial-gradient(circle at 20% 25%, rgba(255, 106, 61, 0.55) 0 2px, transparent 2.5px) 0 0 / 22px 22px, radial-gradient(circle at 70% 60%, rgba(77, 124, 255, 0.55) 0 2px, transparent 2.5px) 0 0 / 26px 26px, radial-gradient(circle at 45% 85%, rgba(11, 11, 14, 0.4) 0 1.6px, transparent 2px) 0 0 / 30px 30px, #f4efe5',
};

export const PATTERN_BACKGROUNDS: BackgroundPreset[] = [
  { id: 'pattern-dots', label: 'Dots', fill: 'pattern:dots', group: 'pattern', preview: PATTERN_PREVIEWS.dots },
  { id: 'pattern-grid', label: 'Grid paper', fill: 'pattern:grid', group: 'pattern', preview: PATTERN_PREVIEWS.grid },
  { id: 'pattern-stripes', label: 'Candy stripes', fill: 'pattern:stripes', group: 'pattern', preview: PATTERN_PREVIEWS.stripes },
  { id: 'pattern-checks', label: 'Gingham', fill: 'pattern:checks', group: 'pattern', preview: PATTERN_PREVIEWS.checks },
  { id: 'pattern-rings', label: 'Rings', fill: 'pattern:rings', group: 'pattern', preview: PATTERN_PREVIEWS.rings },
  { id: 'pattern-confetti', label: 'Confetti', fill: 'pattern:confetti', group: 'pattern', preview: PATTERN_PREVIEWS.confetti },
];

export const BACKGROUNDS: BackgroundPreset[] = [
  { id: 'ink', label: 'Forge Ink', fill: '#0b0b0e', group: 'solid' },
  { id: 'bone', label: 'Bone', fill: '#f4efe5', group: 'solid' },
  { id: 'paper', label: 'Warm Paper', fill: '#efe7d8', group: 'solid' },
  { id: 'white', label: 'White', fill: '#ffffff', group: 'solid' },
  { id: 'ember', label: 'Ember', fill: '#ff6a3d', group: 'solid' },
  { id: 'volt', label: 'Volt', fill: '#d7ff4f', group: 'solid' },
  { id: 'cobalt', label: 'Cobalt', fill: '#1637d8', group: 'solid' },
  { id: 'forest', label: 'Forest', fill: '#143d2b', group: 'solid' },
  { id: 'aubergine', label: 'Aubergine', fill: '#3b1d5a', group: 'solid' },
  { id: 'blush', label: 'Blush', fill: '#f6c9c0', group: 'solid' },
  { id: 'sky', label: 'Clear Sky', fill: '#bfe3ff', group: 'solid' },
  { id: 'sunset', label: 'Sunset ramp', fill: 'linear-gradient(135deg, #ff8a5b 0%, #ff4f7b 48%, #4c2a85 100%)', group: 'gradient' },
  { id: 'limewash', label: 'Lime wash', fill: 'linear-gradient(160deg, #e6ff8a 0%, #9be7c4 100%)', group: 'gradient' },
  { id: 'midnight', label: 'Midnight', fill: 'linear-gradient(145deg, #0b0b0e 0%, #1c2340 55%, #3a1c52 100%)', group: 'gradient' },
  { id: 'dusk', label: 'Dusk', fill: 'linear-gradient(135deg, #2c1b5e 0%, #9b3d7a 55%, #ff8a5b 100%)', group: 'gradient' },
  { id: 'noir', label: 'Noir', fill: 'linear-gradient(120deg, #151515 0%, #2b2b2b 100%)', group: 'gradient' },
  { id: 'citrus', label: 'Citrus', fill: 'linear-gradient(135deg, #ffb347 0%, #ff6a3d 45%, #d7ff4f 100%)', group: 'gradient' },
  { id: 'lagoon', label: 'Lagoon', fill: 'linear-gradient(150deg, #0e2a47 0%, #1b6ca8 50%, #7fe3d4 100%)', group: 'gradient' },
  { id: 'cherry', label: 'Cherry soda', fill: 'linear-gradient(135deg, #ff5f6d 0%, #ffc371 100%)', group: 'gradient' },
  { id: 'grape', label: 'Grape fizz', fill: 'linear-gradient(135deg, #6a11cb 0%, #2575fc 100%)', group: 'gradient' },
  { id: 'mintfade', label: 'Mint fade', fill: 'linear-gradient(180deg, #f4efe5 0%, #b8f0dd 100%)', group: 'gradient' },
  { id: 'peach', label: 'Peach paper', fill: 'linear-gradient(160deg, #fff1e6 0%, #ffd0b8 55%, #ff9b7a 100%)', group: 'gradient' },
  { id: 'nightfall', label: 'Nightfall', fill: 'linear-gradient(160deg, #05060a 0%, #1b1f3b 60%, #ff6a3d 100%)', group: 'gradient' },
  { id: 'bluehour', label: 'Blue hour', fill: 'linear-gradient(135deg, #0f2027 0%, #203a43 50%, #2c5364 100%)', group: 'gradient' },
  { id: 'coralreef', label: 'Coral reef', fill: 'linear-gradient(140deg, #ff6a3d 0%, #ff4f9a 50%, #4d7cff 100%)', group: 'gradient' },
  { id: 'matcha', label: 'Matcha latte', fill: 'linear-gradient(150deg, #e9f5c9 0%, #9ccf7a 55%, #2f6b45 100%)', group: 'gradient' },
  ...PATTERN_BACKGROUNDS,
];

export const BACKGROUND_GROUPS: { id: 'solid' | 'gradient' | 'pattern'; label: string; hint: string }[] = [
  { id: 'solid', label: 'Solid colours', hint: 'Flat colour fills for the artboard.' },
  { id: 'gradient', label: 'Gradients', hint: 'Eased multi-stop gradients drawn at any size.' },
  { id: 'pattern', label: 'Patterns', hint: 'Repeating tiles drawn by the engine — they stay crisp at every zoom.' },
];

export const SHAPE_COLORS = ['#ff6a3d', '#d7ff4f', '#4d7cff', '#f4efe5', '#0b0b0e', '#f6c9c0'];

export const BLEND_MODES = [
  'source-over',
  'multiply',
  'screen',
  'overlay',
  'darken',
  'lighten',
  'color-dodge',
  'color-burn',
  'hard-light',
  'soft-light',
  'difference',
  'exclusion',
  'hue',
  'saturation',
  'color',
  'luminosity',
] as const;

export type BlendMode = (typeof BLEND_MODES)[number];

export const MAX_HISTORY = 60;
export const DEFAULT_BRAND = {
  name: 'Myriad Studio',
  colors: ['#0b0b0e', '#f4efe5', '#ff6a3d', '#d7ff4f', '#4d7cff'],
  headingFont: 'Syne',
  bodyFont: 'Manrope',
};
