import { createRng, hashSeed, readableInk } from './color-tools';
import { e, l, r, t } from './template-kit';
import { TEMPLATE_CATEGORIES, type TemplateCategory, type TemplateDef, type TemplateElement } from './templates';

/**
 * Procedural template generator.
 *
 * Every template is derived from a seed, a category and an index, so the same seed always yields the same
 * designs and a new seed yields a fresh batch. Combinations: 12 palettes × 5 display faces × 16 headlines
 * × copy pools × layout variants per category — far more than "thousands" of distinct, valid starting points.
 */

interface Palette {
  name: string;
  bg: string;
  ink: string;
  accent: string;
  accent2: string;
  surface: string;
}

const PALETTES: Palette[] = [
  { name: 'Ember Night', bg: '#0b0b0e', ink: '#f4efe5', accent: '#ff6a3d', accent2: '#d7ff4f', surface: '#1b1b21' },
  { name: 'Paper & Ink', bg: '#f4efe5', ink: '#0b0b0e', accent: '#ff6a3d', accent2: '#1637d8', surface: '#e7dfd0' },
  { name: 'Cobalt Pop', bg: '#0d1b4c', ink: '#f4efe5', accent: '#d7ff4f', accent2: '#ff6a3d', surface: '#16308a' },
  { name: 'Blush Studio', bg: '#f6c9c0', ink: '#2a1420', accent: '#3b1d5a', accent2: '#fff4e8', surface: '#fbe3dc' },
  { name: 'Forest Signal', bg: '#143d2b', ink: '#f4efe5', accent: '#d7ff4f', accent2: '#ffb347', surface: '#1f5540' },
  { name: 'Aubergine', bg: '#2a1340', ink: '#f4efe5', accent: '#ff8a6b', accent2: '#8ff0d0', surface: '#3f1f5e' },
  { name: 'Sand & Sea', bg: '#efe3cf', ink: '#132a33', accent: '#1f8a8a', accent2: '#ff6a3d', surface: '#fbf5ea' },
  { name: 'Mono Volt', bg: '#111114', ink: '#f4efe5', accent: '#d7ff4f', accent2: '#8a8f9c', surface: '#202027' },
  { name: 'Rose Ink', bg: '#e0476f', ink: '#fff6ef', accent: '#0b0b0e', accent2: '#ffe27a', surface: '#f26d8f' },
  { name: 'Midnight Sky', bg: '#0b1026', ink: '#e9efff', accent: '#4d7cff', accent2: '#ffd166', surface: '#18214a' },
  { name: 'Mint Press', bg: '#dff5ec', ink: '#0b2a22', accent: '#ff6a3d', accent2: '#1f8a8a', surface: '#f3fbf7' },
  { name: 'Sunburst', bg: '#ffd166', ink: '#1a1205', accent: '#0b0b0e', accent2: '#ff6a3d', surface: '#ffe39b' },
];

const DISPLAY_FONTS: { font: string; weight: number }[] = [
  { font: 'Syne', weight: 800 },
  { font: 'Archivo Black', weight: 400 },
  { font: 'Bebas Neue', weight: 400 },
  { font: 'Playfair Display', weight: 800 },
  { font: 'Space Grotesk', weight: 700 },
];

const EYEBROWS = [
  'MYRIAD / STUDIO SERIES',
  'NEW SEASON · VOL. 04',
  'A PIXELFORGE ORIGINAL',
  'LIMITED RUN / 100',
  'DESIGNED IN THE OPEN',
  'INDEPENDENT SINCE 2026',
  'ISSUE 12 · FREE PRESS',
  'MADE ON A CANVAS',
];

const HEADLINES: [string, string][] = [
  ['MAKE', 'NOISE.'],
  ['STAY', 'CURIOUS.'],
  ['BIG', 'ENERGY.'],
  ['SOFT', 'POWER.'],
  ['NIGHT', 'SCHOOL.'],
  ['SLOW', 'BURN.'],
  ['FRESH', 'DROP.'],
  ['OPEN', 'HOUSE.'],
  ['WILD', 'IDEAS.'],
  ['GOOD', 'TIMES.'],
  ['NEW', 'WAVE.'],
  ['PURE', 'FORM.'],
  ['LOUD', 'COLOR.'],
  ['BOLD', 'MOVES.'],
  ['TRUE', 'NORTH.'],
  ['DREAM', 'BIGGER.'],
];

const SUBHEADS = [
  'A short line of copy that sets the scene and invites people in.',
  'Independent type, colour and good accidents — every week.',
  'Small-batch design for people who like their ideas loud.',
  'Tickets, times and the full line-up are one tap away.',
  'Built in the open, shipped from your browser, owned by you.',
  'New work, fresh colours and a reason to leave the house.',
];

const CTAS = ['GET TICKETS', 'BOOK A SPOT', 'SHOP THE DROP', 'LEARN MORE', 'START FREE', 'RSVP NOW', 'SEE THE WORK', 'JOIN THE LIST'];
const FOOTERS = ['hello@yourstudio.com', 'yourstudio.com', 'FRI 19.12 · THE FOUNDRY', 'DOORS 19:00 · FREE ENTRY', 'EDITION OF 100 · NUMBERED', 'MADE WITH PIXELFORGE'];

export const GENERATED_SIZES: Record<TemplateCategory, [number, number]> = {
  'Instagram post': [1080, 1080],
  'Instagram story': [1080, 1920],
  'YouTube thumbnail': [1280, 720],
  'YouTube banner': [2560, 1440],
  Logo: [800, 800],
  Poster: [1080, 1350],
  Flyer: [1080, 1528],
  Presentation: [1920, 1080],
  'Business card': [1050, 600],
  Advertisement: [1080, 1350],
  'Social graphic': [1080, 1080],
  'Website banner': [1600, 600],
  'Product graphic': [1080, 1080],
  Document: [1240, 1754],
};

interface Copy {
  eyebrow: string;
  headline: [string, string];
  subhead: string;
  cta: string;
  footer: string;
}

interface Ctx {
  W: number;
  H: number;
  pal: Palette;
  copy: Copy;
  display: string;
  weight: number;
}

const clampSize = (minimum: number, value: number, maximum: number): number => Math.max(minimum, Math.round(Math.min(maximum, value)));

/** Largest font size (up to `maxSize`) at which `chars` characters of display type fit inside `boxW` with average glyph width 0.6 em. */
function fitSize(boxW: number, chars: number, maxSize: number, factor = 0.6): number {
  return Math.max(12, Math.round(Math.min(maxSize, boxW / Math.max(1, chars * factor))));
}

function textScale(ctx: Ctx) {
  return {
    eyebrow: clampSize(12, ctx.W * 0.021, 44),
    sub: clampSize(13, ctx.W * 0.028, 54),
    foot: clampSize(11, ctx.W * 0.018, 30),
  };
}

/** Rounded pill with centred label. Text colour is chosen for contrast against the pill fill. */
function pill(x: number, y: number, w: number, h: number, fill: string, label: string, font: string, weight = 800, align: 'left' | 'center' | 'right' = 'center'): TemplateElement[] {
  const size = clampSize(11, Math.min(h * 0.36, (w * 0.9) / Math.max(1, label.length * 0.6)), 42);
  return [
    r(x, y, w, h, fill, { rx: Math.round(h / 2) }),
    t(x, y + (h - size * 1.3) / 2, w, label, size, font, readableInk(fill), { weight, align }),
  ];
}

function eyebrow(ctx: Ctx, x: number, y: number, w: number, color: string, align: 'left' | 'center' | 'right' = 'left'): TemplateElement {
  return t(x, y, w, ctx.copy.eyebrow, textScale(ctx).eyebrow, 'DM Mono', color, { letterSpacing: 2, opacity: 0.85, align });
}

/* ------------------------------------------------------------------ portrait layouts */

function portraitElements(ctx: Ctx, variant: string): TemplateElement[] {
  const { W, H, pal, copy } = ctx;
  const pad = Math.round(W * 0.055);
  const box = W - 2 * pad;
  const scale = textScale(ctx);
  const headExtra = { weight: ctx.weight, lineHeight: 0.86, letterSpacing: -Math.round(W * 0.006) };
  const longest = Math.max(copy.headline[0].length, copy.headline[1].length) + 1;

  if (variant === 'sun') {
    const circle = Math.round(W * 0.62);
    const headSize = fitSize(box, longest, W * 0.165);
    const bandY = Math.round(H * 0.83);
    const bandH = Math.round(H * 0.085);
    const ctaSize = clampSize(12, Math.min(bandH * 0.42, (box * 0.86) / (copy.cta.length * 0.6)), 44);
    return [
      e(Math.round(W * 0.42), Math.round(H * 0.06), circle, circle, pal.accent),
      e(Math.round(W * 0.8), Math.round(H * 0.045), Math.round(W * 0.085), Math.round(W * 0.085), pal.accent2),
      eyebrow(ctx, pad, pad, W * 0.55, pal.ink),
      t(pad, Math.round(H * 0.44), box, copy.headline.join('\n'), headSize, ctx.display, pal.ink, headExtra),
      t(pad, Math.round(H * 0.65), Math.round(W * 0.52), copy.subhead, scale.sub, 'Manrope', pal.ink, { lineHeight: 1.3, opacity: 0.86 }),
      r(pad, bandY, box, bandH, pal.accent2, { rx: Math.round(bandH * 0.32) }),
      t(pad, bandY + (bandH - ctaSize * 1.3) / 2, box, copy.cta, ctaSize, 'Manrope', readableInk(pal.accent2), { weight: 800, align: 'center' }),
      t(pad, Math.round(H * 0.94), box, copy.footer, scale.foot, 'DM Mono', pal.ink, { opacity: 0.65 }),
    ];
  }

  if (variant === 'split') {
    const seam = Math.round(H * 0.42);
    const headSize = fitSize(box, longest, W * 0.165);
    const topInk = readableInk(pal.accent);
    const pillH = Math.round(H * 0.05);
    const pillW = Math.round(W * 0.31);
    return [
      r(0, 0, W, seam, pal.accent),
      eyebrow(ctx, pad, pad, W * 0.6, topInk),
      e(Math.round(W * 0.66), Math.round(H * 0.075), Math.round(W * 0.2), Math.round(W * 0.2), pal.accent2),
      r(0, seam, W, H - seam, pal.ink),
      t(pad, Math.round(H * 0.47), box, copy.headline.join('\n'), headSize, ctx.display, pal.bg, headExtra),
      t(pad, Math.round(H * 0.77), Math.round(W * 0.56), copy.subhead, scale.sub, 'Manrope', pal.bg, { lineHeight: 1.3, opacity: 0.84 }),
      ...pill(W - pad - pillW, Math.round(H * 0.775), pillW, pillH, pal.accent2, copy.cta, 'Manrope'),
      t(pad, Math.round(H * 0.94), Math.round(W * 0.56), copy.footer, scale.foot, 'DM Mono', pal.bg, { opacity: 0.65 }),
    ];
  }

  if (variant === 'frame') {
    const inset = pad;
    const inner = inset + Math.round(pad * 0.6);
    const square = Math.round(W * 0.075);
    const innerBox = W - 2 * inner - Math.round(W * 0.06);
    const headSize = fitSize(innerBox, longest, W * 0.15);
    const pillH = Math.round(H * 0.052);
    return [
      r(inset, inset, W - 2 * inset, H - 2 * inset, pal.surface, { rx: Math.round(W * 0.05) }),
      e(Math.round(W * 0.5), Math.round(H * 0.085), Math.round(W * 0.34), Math.round(W * 0.34), pal.accent),
      r(inner, Math.round(H * 0.085), square, square, pal.accent2, { rx: Math.round(W * 0.012) }),
      eyebrow(ctx, inner + square + Math.round(W * 0.025), Math.round(H * 0.085) + Math.round(square * 0.28), innerBox - square, pal.ink),
      t(inner, Math.round(H * 0.42), innerBox, copy.headline.join('\n'), headSize, ctx.display, pal.ink, headExtra),
      t(inner, Math.round(H * 0.69), Math.round(W * 0.5), copy.subhead, scale.sub, 'Manrope', pal.ink, { lineHeight: 1.3, opacity: 0.8 }),
      ...pill(inner, Math.round(H * 0.855), Math.round(W * 0.36), pillH, pal.accent, copy.cta, 'Manrope'),
      t(inner, Math.round(H * 0.935), innerBox, copy.footer, scale.foot, 'DM Mono', pal.ink, { opacity: 0.6 }),
    ];
  }

  // 'stack' (default)
  const circle = Math.round(W * 0.6);
  const headSize = fitSize(box, longest, W * 0.165);
  const pillH = Math.round(H * 0.052);
  return [
    e(Math.round(W * 0.48), Math.round(H * 0.075), circle, circle, pal.accent),
    e(pad, Math.round(H * 0.085), Math.round(W * 0.05), Math.round(W * 0.05), pal.accent2),
    eyebrow(ctx, pad, pad, W * 0.6, pal.ink),
    t(pad, Math.round(H * 0.4), box, copy.headline.join('\n'), headSize, ctx.display, pal.ink, headExtra),
    t(pad, Math.round(H * 0.75), Math.round(W * 0.64), copy.subhead, scale.sub, 'Manrope', pal.ink, { lineHeight: 1.3, opacity: 0.86 }),
    ...pill(pad, Math.round(H * 0.87), Math.round(W * 0.36), pillH, pal.accent2, copy.cta, 'Manrope'),
    l(pad, Math.round(H * 0.94), box, 0, pal.ink, { opacity: 0.25 }),
    t(pad, Math.round(H * 0.953), box, copy.footer, scale.foot, 'DM Mono', pal.ink, { opacity: 0.65, letterSpacing: 1 }),
  ];
}

/* ------------------------------------------------------------------ square layouts */

function squareElements(ctx: Ctx, variant: string): TemplateElement[] {
  const { W, H, pal, copy } = ctx;
  const pad = Math.round(W * 0.06);
  const box = W - 2 * pad;
  const scale = textScale(ctx);
  const headExtra = { weight: ctx.weight, lineHeight: 0.86, letterSpacing: -Math.round(W * 0.006) };
  const longest = Math.max(copy.headline[0].length, copy.headline[1].length) + 1;

  if (variant === 'badge') {
    const headSize = fitSize(box, longest, W * 0.13);
    const cardY = Math.round(H * 0.665);
    const cardH = Math.round(H * 0.27);
    const innerX = pad + Math.round(W * 0.035);
    const pillH = Math.round(H * 0.06);
    const pillW = Math.round(W * 0.29);
    return [
      e(Math.round(W * 0.72), Math.round(H * 0.055), Math.round(W * 0.23), Math.round(W * 0.23), pal.accent),
      eyebrow(ctx, pad, pad, W * 0.55, pal.ink),
      t(pad, Math.round(H * 0.2), box, copy.headline.join('\n'), headSize, ctx.display, pal.ink, headExtra),
      r(pad, cardY, box, cardH, pal.surface, { rx: Math.round(W * 0.04) }),
      t(innerX, cardY + Math.round(cardH * 0.14), Math.round(W * 0.48), copy.subhead, scale.sub, 'Manrope', pal.ink, { lineHeight: 1.3, opacity: 0.86 }),
      t(innerX, cardY + Math.round(cardH * 0.74), Math.round(W * 0.46), copy.footer, scale.foot, 'DM Mono', pal.ink, { opacity: 0.6 }),
      ...pill(W - pad - Math.round(W * 0.035) - pillW, cardY + Math.round(cardH * 0.3), pillW, pillH, pal.accent2, copy.cta, 'Manrope'),
    ];
  }

  if (variant === 'offset') {
    const left = Math.round(W * 0.07);
    const boxW = W - left - Math.round(W * 0.1);
    const headSize = fitSize(boxW, longest, W * 0.145);
    const circle = Math.round(W * 0.5);
    const pillH = Math.round(H * 0.06);
    return [
      r(0, 0, Math.round(W * 0.035), H, pal.accent),
      e(Math.round(W * 0.62), Math.round(H * 0.68), circle, circle, pal.accent2),
      eyebrow(ctx, left, Math.round(H * 0.06), W * 0.6, pal.ink),
      t(left, Math.round(H * 0.2), boxW, copy.headline.join('\n'), headSize, ctx.display, pal.ink, headExtra),
      t(left, Math.round(H * 0.56), Math.round(W * 0.62), copy.subhead, scale.sub, 'Manrope', pal.ink, { lineHeight: 1.3, opacity: 0.85 }),
      ...pill(left, Math.round(H * 0.79), Math.round(W * 0.36), pillH, pal.accent, copy.cta, 'Manrope'),
      t(left, Math.round(H * 0.945), Math.round(W * 0.6), copy.footer, scale.foot, 'DM Mono', pal.ink, { opacity: 0.6 }),
    ];
  }

  if (variant === 'blocks') {
    const headSize = fitSize(box, longest, W * 0.14);
    const bandY = Math.round(H * 0.52);
    const bandH = Math.round(H * 0.2);
    const ctaSize = clampSize(14, Math.min(W * 0.06, bandH * 0.32, (box * 0.92) / (copy.cta.length * 0.62)), 76);
    return [
      r(0, 0, W, bandY, pal.surface),
      e(Math.round(W * 0.84), Math.round(H * 0.06), Math.round(W * 0.08), Math.round(W * 0.08), pal.accent2),
      eyebrow(ctx, pad, pad, W * 0.6, pal.ink),
      t(pad, Math.round(H * 0.15), box, copy.headline.join('\n'), headSize, ctx.display, pal.ink, headExtra),
      r(0, bandY, W, bandH, pal.accent),
      t(pad, bandY + Math.round(bandH * 0.3), box, copy.cta, ctaSize, ctx.display, readableInk(pal.accent), { align: 'center', weight: ctx.weight }),
      t(pad, Math.round(H * 0.76), box, copy.subhead, scale.sub, 'Manrope', pal.ink, { align: 'center', lineHeight: 1.3, opacity: 0.85 }),
      t(pad, Math.round(H * 0.9), box, copy.footer, scale.foot, 'DM Mono', pal.ink, { align: 'center', opacity: 0.6 }),
    ];
  }

  // 'centred' (default)
  const headSize = fitSize(Math.round(W * 0.8), longest, W * 0.145);
  const circle = Math.round(W * 0.58);
  const pillH = Math.round(H * 0.06);
  return [
    e(Math.round(W * 0.21), Math.round(H * 0.18), circle, circle, pal.accent),
    e(Math.round(W * 0.8), Math.round(H * 0.09), Math.round(W * 0.05), Math.round(W * 0.05), pal.accent2),
    eyebrow(ctx, pad, pad, box, pal.ink, 'center'),
    t(Math.round(W * 0.1), Math.round(H * 0.3), Math.round(W * 0.8), copy.headline.join('\n'), headSize, ctx.display, readableInk(pal.accent), { ...headExtra, align: 'center' }),
    t(Math.round(W * 0.2), Math.round(H * 0.69), Math.round(W * 0.6), copy.subhead, scale.sub, 'Manrope', pal.ink, { align: 'center', lineHeight: 1.3, opacity: 0.84 }),
    ...pill(Math.round(W * 0.34), Math.round(H * 0.845), Math.round(W * 0.32), pillH, pal.ink, copy.cta, 'Manrope'),
    t(pad, Math.round(H * 0.945), box, copy.footer, scale.foot, 'DM Mono', pal.ink, { align: 'center', opacity: 0.6 }),
  ];
}

/* ------------------------------------------------------------------ wide layouts */

function wideElements(ctx: Ctx, variant: string): TemplateElement[] {
  const { W, H, pal, copy } = ctx;
  const scale = textScale(ctx);
  const flat = `${copy.headline[0]} ${copy.headline[1]}`;

  if (variant === 'band') {
    const pad = Math.round(H * 0.09);
    const boxW = Math.round(W * 0.66);
    const headSize = fitSize(boxW, flat.length, Math.min(W * 0.07, H * 0.15), 0.58);
    const bandY = Math.round(H * 0.72);
    const bandH = H - bandY;
    const bandInk = readableInk(pal.accent);
    const subSize = clampSize(13, H * 0.042, 40);
    const pillW = Math.round(W * 0.2);
    const pillH = Math.round(H * 0.12);
    return [
      e(Math.round(W * 0.74), Math.round(H * 0.07), Math.round(H * 0.56), Math.round(H * 0.56), pal.accent2),
      eyebrow(ctx, pad, pad, boxW, pal.ink),
      t(pad, Math.round(H * 0.22), boxW, flat, headSize, ctx.display, pal.ink, { weight: ctx.weight, lineHeight: 0.95 }),
      r(0, bandY, W, bandH, pal.accent),
      t(pad, bandY + Math.round(bandH * 0.2), Math.round(W * 0.52), copy.subhead, subSize, 'Manrope', bandInk, { lineHeight: 1.25, opacity: 0.9 }),
      ...pill(W - pad - pillW, bandY + Math.round((bandH - pillH) / 2), pillW, pillH, bandInk, copy.cta, 'Manrope'),
    ];
  }

  // 'left' (default)
  const pad = Math.round(H * 0.09);
  const boxW = Math.round(W * 0.58);
  const headSize = fitSize(boxW, flat.length, Math.min(W * 0.074, H * 0.15), 0.58);
  const circle = Math.round(H * 0.72);
  const pillW = Math.round(W * 0.2);
  const pillH = Math.round(H * 0.11);
  return [
    e(Math.round(W * 0.66), Math.round(H * 0.14), circle, circle, pal.accent),
    r(Math.round(W * 0.61), Math.round(H * 0.6), Math.round(H * 0.22), Math.round(H * 0.22), pal.accent2, { rx: Math.round(H * 0.045) }),
    e(Math.round(W * 0.92), Math.round(H * 0.06), Math.round(H * 0.09), Math.round(H * 0.09), pal.accent2),
    eyebrow(ctx, pad, pad, boxW, pal.ink),
    t(pad, Math.round(H * 0.25), boxW, flat, headSize, ctx.display, pal.ink, { weight: ctx.weight, lineHeight: 0.95 }),
    t(pad, Math.round(H * 0.57), Math.round(W * 0.5), copy.subhead, scale.sub, 'Manrope', pal.ink, { lineHeight: 1.3, opacity: 0.84 }),
    ...pill(pad, Math.round(H * 0.79), pillW, pillH, pal.accent, copy.cta, 'Manrope'),
    t(pad + pillW + Math.round(W * 0.025), Math.round(H * 0.82), Math.round(W * 0.3), copy.footer, scale.foot, 'DM Mono', pal.ink, { opacity: 0.6 }),
  ];
}

/* ------------------------------------------------------------------ public API */

function orientationOf(width: number, height: number): 'portrait' | 'square' | 'wide' {
  const aspect = width / height;
  if (aspect > 1.2) return 'wide';
  if (aspect < 0.85) return 'portrait';
  return 'square';
}

const VARIANTS = {
  portrait: ['stack', 'sun', 'split', 'frame'],
  square: ['centred', 'badge', 'offset', 'blocks'],
  wide: ['left', 'band'],
} as const;

function titleCase(text: string): string {
  return text
    .toLowerCase()
    .replace(/(^|[\s.])([a-z])/g, (_, lead: string, char: string) => `${lead}${char.toUpperCase()}`);
}

function categorySlug(category: TemplateCategory): string {
  return category.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

/** Build one procedural template. Deterministic for a given category, seed and index. */
export function buildGeneratedTemplate(category: TemplateCategory, seed: number, index: number): TemplateDef {
  const safeCategory = category in GENERATED_SIZES ? category : 'Poster';
  const safeSeed = (Math.floor(Number.isFinite(seed) ? seed : 1) >>> 0) || 1;
  const rng = createRng(hashSeed(`${safeCategory}:${safeSeed}:${index}`));
  const pick = <T>(items: T[]): T => items[Math.floor(rng() * items.length) % items.length];
  const [W, H] = GENERATED_SIZES[safeCategory];
  const orientation = orientationOf(W, H);
  const variants = VARIANTS[orientation];
  const variant = pick([...variants]);
  const display = pick(DISPLAY_FONTS);
  const copy: Copy = {
    eyebrow: pick(EYEBROWS),
    headline: pick(HEADLINES),
    subhead: pick(SUBHEADS),
    cta: pick(CTAS),
    footer: pick(FOOTERS),
  };
  const pal = pick(PALETTES);
  const ctx: Ctx = { W, H, pal, copy, display: display.font, weight: display.weight };
  const elements = orientation === 'portrait' ? portraitElements(ctx, variant) : orientation === 'square' ? squareElements(ctx, variant) : wideElements(ctx, variant);
  const title = titleCase(copy.headline.join(' '));
  return {
    id: `gen-${categorySlug(safeCategory)}-${safeSeed.toString(36)}-${index}`,
    title,
    category: safeCategory,
    blurb: `Generated ${safeCategory.toLowerCase()} — ${pal.name} palette, ${display.font} type, “${variant}” layout.`,
    width: W,
    height: H,
    background: pal.bg,
    palette: [pal.bg, pal.ink, pal.accent, pal.accent2, pal.surface],
    elements,
  };
}

export interface GenerateTemplatesOptions {
  seed?: number;
  /** How many designs to produce, 1–60 (default 12). */
  count?: number;
  category?: 'All' | TemplateCategory;
}

/**
 * Generate a batch of fresh templates. Categories are taken from the requested one or cycled through all
 * fourteen so a batch covers the whole library. Same options always give the same batch.
 */
export function generateTemplates(options: GenerateTemplatesOptions = {}): TemplateDef[] {
  const seed = (Math.floor(Number.isFinite(options.seed) ? Number(options.seed) : 1) >>> 0) || 1;
  const count = Math.min(60, Math.max(1, Math.round(Number.isFinite(options.count) ? Number(options.count) : 12)));
  const pool: TemplateCategory[] =
    options.category && options.category !== 'All' && options.category in GENERATED_SIZES
      ? [options.category]
      : (TEMPLATE_CATEGORIES.filter((item) => item !== 'All') as TemplateCategory[]);
  const out: TemplateDef[] = [];
  for (let index = 0; index < count; index += 1) {
    out.push(buildGeneratedTemplate(pool[index % pool.length], seed, index));
  }
  return out;
}
