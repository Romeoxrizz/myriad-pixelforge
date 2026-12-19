import { EXTRA_TEMPLATES } from './templates-extra';
import { e, l, r, t } from './template-kit';

export type TemplateCategory =
  | 'Instagram post'
  | 'Instagram story'
  | 'YouTube thumbnail'
  | 'YouTube banner'
  | 'Logo'
  | 'Poster'
  | 'Flyer'
  | 'Presentation'
  | 'Business card'
  | 'Advertisement'
  | 'Social graphic'
  | 'Website banner'
  | 'Product graphic'
  | 'Document';

export interface TemplateElement {
  type: 'rect' | 'ellipse' | 'text' | 'line';
  x: number;
  y: number;
  w: number;
  h: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  rx?: number;
  opacity?: number;
  text?: string;
  font?: string;
  size?: number;
  weight?: number;
  align?: 'left' | 'center' | 'right';
  lineHeight?: number;
  letterSpacing?: number;
  italic?: boolean;
}

export interface TemplateDef {
  id: string;
  title: string;
  category: TemplateCategory;
  blurb: string;
  width: number;
  height: number;
  background: string;
  palette: string[];
  elements: TemplateElement[];
}

export const TEMPLATES: TemplateDef[] = [
  {
    id: 'ember-poster',
    title: 'Make Noise',
    category: 'Poster',
    blurb: 'A loud editorial poster with a molten sun and oversized type.',
    width: 1080,
    height: 1350,
    background: '#0b0b0e',
    palette: ['#0b0b0e', '#f4efe5', '#ff6a3d', '#d7ff4f'],
    elements: [
      e(520, 140, 480, 480, '#ff6a3d'),
      e(760, 100, 90, 90, '#d7ff4f'),
      t(60, 60, 600, 'MYRIAD / POSTER SERIES 01', 22, 'DM Mono', '#f4efe5', { letterSpacing: 2 }),
      t(56, 520, 980, 'MAKE\nNOISE.', 220, 'Syne', '#f4efe5', { weight: 800, lineHeight: 0.86, letterSpacing: -8 }),
      l(60, 940, 960, 0, '#f4efe5', { opacity: 0.25 }),
      t(60, 980, 520, 'A night of type, colour and\nbeautiful accidents.', 36, 'Manrope', '#f4efe5', { lineHeight: 1.25 }),
      t(700, 980, 320, 'FRI 19.12\nDOORS 19:00\nTHE FOUNDRY', 24, 'DM Mono', '#d7ff4f', { lineHeight: 1.5, align: 'right' }),
      r(60, 1190, 300, 64, '#d7ff4f', { rx: 32 }),
      t(60, 1207, 300, 'GET A TICKET →', 22, 'Manrope', '#0b0b0e', { weight: 800, align: 'center' }),
      t(60, 1290, 600, 'MYRIAD PIXELFORGE', 20, 'DM Mono', '#f4efe5', { opacity: 0.6, letterSpacing: 3 }),
      r(968, 1202, 52, 52, '#ff6a3d'),
      r(984, 1186, 20, 20, '#0b0b0e'),
    ],
  },
  {
    id: 'atelier-flyer',
    title: 'Atelier No. 07',
    category: 'Flyer',
    blurb: 'Warm, gallery-like flyer with a serif headline and concentric still life.',
    width: 1080,
    height: 1350,
    background: '#efe7d8',
    palette: ['#efe7d8', '#0b0b0e', '#b9472f'],
    elements: [
      r(40, 40, 1000, 1270, 'transparent', { stroke: '#0b0b0e', strokeWidth: 2 }),
      t(84, 80, 500, 'ATELIER NO. 07', 22, 'DM Mono', '#0b0b0e', { letterSpacing: 4 }),
      t(84, 130, 920, 'Objects for\nslow living.', 150, 'Playfair Display', '#0b0b0e', { weight: 500, lineHeight: 0.92 }),
      e(520, 560, 440, 440, '#b9472f'),
      e(600, 680, 300, 300, '#efe7d8'),
      e(660, 740, 180, 180, '#0b0b0e'),
      t(84, 960, 430, 'A considered collection of\nceramics, light and linen —\nmade in small batches.', 31, 'Manrope', '#0b0b0e', { lineHeight: 1.35 }),
      l(540, 990, 450, 0, '#0b0b0e', { strokeWidth: 2 }),
      t(540, 1020, 450, 'PRIVATE VIEW\nTHU 04.12 — 18:00\n14 GLASSHOUSE LANE', 22, 'DM Mono', '#0b0b0e', { lineHeight: 1.6 }),
      t(84, 1222, 620, 'ATELIER@MYRIAD.STUDIO', 20, 'DM Mono', '#0b0b0e', { letterSpacing: 2 }),
      t(750, 1222, 250, '07 / 12', 20, 'DM Mono', '#0b0b0e', { align: 'right' }),
    ],
  },
  {
    id: 'new-drop-instagram',
    title: 'New Drop',
    category: 'Instagram post',
    blurb: 'Cobalt and volt product-drop announcement built around giant type.',
    width: 1080,
    height: 1080,
    background: '#1637d8',
    palette: ['#1637d8', '#d7ff4f', '#f4efe5', '#ff6a3d'],
    elements: [
      e(720, -140, 520, 520, '#d7ff4f'),
      t(60, 50, 600, 'MYRIAD GOODS / VOL. 3', 22, 'DM Mono', '#f4efe5', { letterSpacing: 3 }),
      t(56, 220, 980, 'NEW\nDROP', 290, 'Syne', '#f4efe5', { weight: 800, lineHeight: 0.84, letterSpacing: -12 }),
      l(60, 790, 960, 0, '#f4efe5', { strokeWidth: 3 }),
      t(60, 820, 640, 'Limited-run objects for people\nwho notice the details.', 32, 'Manrope', '#f4efe5', { lineHeight: 1.25 }),
      r(760, 820, 260, 70, '#ff6a3d', { rx: 35 }),
      t(760, 839, 260, 'SHOP NOW →', 24, 'Manrope', '#0b0b0e', { weight: 800, align: 'center' }),
      t(60, 1000, 500, 'THURSDAY 10:00 CET', 20, 'DM Mono', '#d7ff4f', { letterSpacing: 2 }),
      r(890, 1000, 50, 50, '#0b0b0e'),
      r(930, 960, 50, 50, '#f4efe5'),
    ],
  },
  {
    id: 'slow-mornings-story',
    title: 'Slow Mornings',
    category: 'Instagram story',
    blurb: 'A soft blush story template with an editorial serif and arched vignette.',
    width: 1080,
    height: 1920,
    background: '#f6c9c0',
    palette: ['#f6c9c0', '#ff6a3d', '#efe7d8', '#e7b44a', '#0b0b0e'],
    elements: [
      r(0, 0, 1080, 360, '#ff6a3d'),
      t(70, 64, 700, 'THE SLOW EDIT', 24, 'DM Mono', '#0b0b0e', { letterSpacing: 4 }),
      t(64, 112, 960, 'Slow\nmornings.', 200, 'Cormorant Garamond', '#0b0b0e', { weight: 600, lineHeight: 0.83, italic: true }),
      r(90, 610, 900, 920, '#efe7d8', { rx: 400 }),
      e(330, 850, 420, 420, '#e7b44a'),
      e(400, 920, 280, 280, '#b9472f'),
      r(420, 1300, 240, 110, '#f4efe5', { rx: 18 }),
      r(510, 1264, 60, 66, '#0b0b0e', { rx: 10 }),
      t(70, 1580, 940, 'A five-step ritual for softer starts:\nwarm water, no screens, one good window.', 34, 'Manrope', '#0b0b0e', { lineHeight: 1.35 }),
      t(70, 1810, 600, 'READ THE JOURNAL →', 24, 'DM Mono', '#0b0b0e', { letterSpacing: 2 }),
      t(760, 1810, 250, '02 / 08', 24, 'DM Mono', '#0b0b0e', { align: 'right' }),
    ],
  },
  {
    id: 'build-in-public-thumbnail',
    title: 'Build In Public',
    category: 'YouTube thumbnail',
    blurb: 'High-contrast thumbnail with heavy type, a bold episode badge and a clear CTA.',
    width: 1280,
    height: 720,
    background: '#0b0b0e',
    palette: ['#0b0b0e', '#d7ff4f', '#f4efe5', '#ff6a3d'],
    elements: [
      r(0, 0, 30, 720, '#d7ff4f'),
      t(70, 48, 800, 'EP. 42 — THE HONEST BUILD', 22, 'DM Mono', '#d7ff4f', { letterSpacing: 2 }),
      t(60, 110, 900, 'BUILD\nIN PUBLIC', 190, 'Archivo Black', '#f4efe5', { lineHeight: 0.88, letterSpacing: -4 }),
      e(860, 250, 360, 360, '#ff6a3d'),
      t(860, 338, 360, '42', 164, 'Archivo Black', '#0b0b0e', { align: 'center' }),
      r(70, 558, 440, 84, '#d7ff4f', { rx: 10 }),
      t(70, 580, 440, 'WATCH THE BREAKDOWN →', 26, 'Manrope', '#0b0b0e', { weight: 800, align: 'center' }),
      t(70, 670, 600, 'MYRIAD PIXELFORGE / YOUTUBE', 18, 'DM Mono', '#f4efe5', { letterSpacing: 2, opacity: 0.65 }),
    ],
  },
  {
    id: 'channel-banner',
    title: 'Make Things Worth Looking At',
    category: 'YouTube banner',
    blurb: 'A safe-area-aware channel banner in forest green, bone and citrus accents.',
    width: 2560,
    height: 1440,
    background: '#143d2b',
    palette: ['#143d2b', '#d7ff4f', '#f4efe5', '#ff6a3d'],
    elements: [
      e(-160, -160, 760, 760, '#d7ff4f'),
      e(2140, 960, 620, 620, '#ff6a3d'),
      t(560, 525, 1000, 'MYRIAD PIXELFORGE', 22, 'DM Mono', '#d7ff4f', { letterSpacing: 4 }),
      t(550, 572, 1120, 'Make things\nworth looking at.', 122, 'Syne', '#f4efe5', { weight: 700, lineHeight: 0.92, letterSpacing: -3 }),
      t(1710, 790, 360, 'Design tutorials,\nbreakdowns and\nopen-source tools.', 28, 'Manrope', '#f4efe5', { lineHeight: 1.4 }),
      t(560, 895, 560, 'NEW EPISODES / EVERY FRIDAY', 22, 'DM Mono', '#f4efe5', { letterSpacing: 2 }),
      t(1710, 575, 360, 'EST. 2026', 20, 'DM Mono', '#d7ff4f', { align: 'right', letterSpacing: 3 }),
    ],
  },
  {
    id: 'monogram-logo',
    title: 'Myriad Monogram',
    category: 'Logo',
    blurb: 'A timeless circular monogram lockup with a serif M and ember accent dot.',
    width: 1080,
    height: 1080,
    background: '#f4efe5',
    palette: ['#f4efe5', '#0b0b0e', '#ff6a3d'],
    elements: [
      e(240, 180, 600, 600, '#0b0b0e'),
      e(256, 196, 568, 568, 'transparent', { stroke: '#f4efe5', strokeWidth: 3 }),
      t(240, 292, 600, 'M', 330, 'Playfair Display', '#f4efe5', { weight: 700, align: 'center', italic: true }),
      e(650, 590, 90, 90, '#ff6a3d'),
      t(240, 840, 600, 'MYRIAD', 58, 'Syne', '#0b0b0e', { weight: 800, align: 'center', letterSpacing: 18 }),
      t(240, 925, 600, 'STUDIO — EST. MMXXVI', 21, 'DM Mono', '#0b0b0e', { align: 'center', letterSpacing: 4 }),
      t(240, 1000, 600, 'Identity mark / primary lockup', 18, 'DM Mono', '#0b0b0e', { align: 'center', opacity: 0.55 }),
    ],
  },
  {
    id: 'open-house-flyer',
    title: 'Open House',
    category: 'Flyer',
    blurb: 'A hot-orange event flyer with condensed caps and a graphic citrus moon.',
    width: 1080,
    height: 1350,
    background: '#ff6a3d',
    palette: ['#ff6a3d', '#d7ff4f', '#0b0b0e'],
    elements: [
      e(560, 80, 460, 460, '#d7ff4f'),
      e(700, 220, 180, 180, '#0b0b0e'),
      t(60, 60, 600, 'MYRIAD STUDIO / OPEN HOUSE', 22, 'DM Mono', '#0b0b0e', { letterSpacing: 3 }),
      t(52, 520, 980, 'OPEN\nHOUSE', 270, 'Bebas Neue', '#0b0b0e', { lineHeight: 0.82, letterSpacing: 2 }),
      l(60, 990, 960, 0, '#0b0b0e', { strokeWidth: 3 }),
      t(60, 1016, 480, 'One evening. Open studios,\nprints, music and good\nconversation.', 32, 'Manrope', '#0b0b0e', { lineHeight: 1.32 }),
      t(620, 1016, 400, 'FRI 19 DEC\n18:00 — LATE\nUNIT 4, THE FORGE', 24, 'DM Mono', '#0b0b0e', { lineHeight: 1.55 }),
      r(60, 1230, 380, 68, '#0b0b0e', { rx: 34 }),
      t(60, 1249, 380, 'RSVP — FREE ENTRY', 22, 'Manrope', '#f4efe5', { weight: 800, align: 'center' }),
      t(720, 1248, 300, '@MYRIAD.STUDIO', 22, 'DM Mono', '#0b0b0e', { align: 'right' }),
    ],
  },
  {
    id: 'new-standard-deck',
    title: 'The New Standard',
    category: 'Presentation',
    blurb: 'An editorial 16:9 cover slide with oversized type and geometric composition.',
    width: 1920,
    height: 1080,
    background: '#f4efe5',
    palette: ['#f4efe5', '#0b0b0e', '#ff6a3d'],
    elements: [
      r(0, 0, 80, 1080, '#ff6a3d'),
      e(1300, 120, 520, 520, '#0b0b0e'),
      e(1430, 250, 260, 260, '#ff6a3d'),
      r(1660, 678, 18, 230, '#0b0b0e'),
      t(150, 110, 700, 'MYRIAD PIXELFORGE / STRATEGY 2027', 24, 'DM Mono', '#0b0b0e', { letterSpacing: 3 }),
      t(142, 305, 1180, 'The New\nStandard.', 178, 'Syne', '#0b0b0e', { weight: 800, lineHeight: 0.9, letterSpacing: -5 }),
      t(150, 752, 780, 'A field guide to designing with intent\nin an age of infinite output.', 38, 'Manrope', '#0b0b0e', { lineHeight: 1.35 }),
      t(150, 970, 500, 'Q1 REVIEW / INTERNAL', 22, 'DM Mono', '#0b0b0e', { letterSpacing: 2 }),
      t(1460, 960, 360, '01', 86, 'DM Mono', '#0b0b0e', { align: 'right' }),
    ],
  },
  {
    id: 'minimal-business-card',
    title: 'Midnight Card',
    category: 'Business card',
    blurb: 'A dark, confident business card with a volt edge and ember dot.',
    width: 1050,
    height: 600,
    background: '#0b0b0e',
    palette: ['#0b0b0e', '#f4efe5', '#d7ff4f', '#ff6a3d'],
    elements: [
      r(0, 0, 20, 600, '#d7ff4f'),
      e(790, 90, 130, 130, '#ff6a3d'),
      t(70, 76, 600, 'ROWAN VALE', 52, 'Syne', '#f4efe5', { weight: 700, letterSpacing: 2 }),
      t(70, 150, 560, 'CREATIVE DIRECTOR', 22, 'DM Mono', '#d7ff4f', { letterSpacing: 4 }),
      l(70, 380, 430, 0, '#f4efe5', { opacity: 0.25 }),
      t(70, 418, 700, 'rowan@myriad.studio\n+31 6 555 0142', 24, 'Manrope', '#f4efe5', { lineHeight: 1.55, opacity: 0.85 }),
      t(70, 530, 700, 'MYRIAD PIXELFORGE', 18, 'DM Mono', '#f4efe5', { letterSpacing: 3, opacity: 0.55 }),
    ],
  },
  {
    id: '48h-sale-ad',
    title: '48H Sale',
    category: 'Advertisement',
    blurb: 'A punchy lime sale ad with oversized type and an inky 48-hour badge.',
    width: 1080,
    height: 1080,
    background: '#d7ff4f',
    palette: ['#d7ff4f', '#0b0b0e', '#ff6a3d'],
    elements: [
      e(640, 80, 440, 440, '#0b0b0e'),
      t(640, 185, 440, '48', 210, 'Archivo Black', '#d7ff4f', { align: 'center' }),
      t(56, 60, 520, 'MYRIAD GOODS / MID-SEASON', 22, 'DM Mono', '#0b0b0e', { letterSpacing: 2 }),
      t(48, 510, 1000, '48H\nSALE', 280, 'Syne', '#0b0b0e', { weight: 800, lineHeight: 0.84, letterSpacing: -12 }),
      l(60, 1000, 960, 0, '#0b0b0e', { strokeWidth: 2 }),
      t(60, 1022, 560, 'UP TO 40% OFF EVERYTHING', 24, 'DM Mono', '#0b0b0e', { letterSpacing: 2 }),
      t(680, 1022, 340, 'ENDS SUNDAY / 23:59', 24, 'DM Mono', '#0b0b0e', { align: 'right', letterSpacing: 1 }),
    ],
  },
  {
    id: 'ideas-in-orbit-banner',
    title: 'Ideas In Orbit',
    category: 'Website banner',
    blurb: 'A wide hero banner with candy-coloured planets and a direct call to action.',
    width: 1920,
    height: 720,
    background: '#1a0e3d',
    palette: ['#1a0e3d', '#f4efe5', '#ff6a3d', '#d7ff4f', '#4d7cff'],
    elements: [
      e(1320, -160, 620, 620, '#ff6a3d'),
      e(1470, 10, 320, 320, '#d7ff4f'),
      e(1160, 330, 180, 180, '#4d7cff'),
      t(110, 84, 700, 'MYRIAD / CREATIVE OS', 22, 'DM Mono', '#d7ff4f', { letterSpacing: 3 }),
      t(100, 150, 1100, 'Your ideas,\nin orbit.', 160, 'Syne', '#f4efe5', { weight: 800, lineHeight: 0.88, letterSpacing: -5 }),
      t(110, 510, 580, 'One calm workspace for design,\nimage editing and visual thinking.', 30, 'Manrope', '#f4efe5', { lineHeight: 1.35, opacity: 0.85 }),
      r(1090, 560, 290, 74, '#ff6a3d', { rx: 37 }),
      t(1090, 580, 290, 'START CREATING →', 24, 'Manrope', '#0b0b0e', { weight: 800, align: 'center' }),
    ],
  },
  {
    id: 'aura-product-card',
    title: 'Aura No. 2',
    category: 'Product graphic',
    blurb: 'A blush skincare product card with a stylised jar and serif product name.',
    width: 1080,
    height: 1080,
    background: '#f6c9c0',
    palette: ['#f6c9c0', '#f4efe5', '#0b0b0e', '#ff6a3d', '#e7b44a'],
    elements: [
      e(170, 520, 740, 120, '#e7b44a', { opacity: 0.55 }),
      r(390, 290, 300, 300, '#f4efe5', { rx: 40, stroke: '#0b0b0e', strokeWidth: 3 }),
      r(420, 328, 240, 92, '#0b0b0e', { rx: 14 }),
      t(420, 344, 240, 'AURA', 56, 'Syne', '#f4efe5', { weight: 800, align: 'center' }),
      e(500, 470, 80, 80, '#ff6a3d'),
      t(60, 60, 600, 'MYRIAD GOODS / OBJECT 02', 22, 'DM Mono', '#0b0b0e', { letterSpacing: 3 }),
      t(56, 748, 760, 'AURA No. 2', 96, 'Playfair Display', '#0b0b0e', { weight: 600 }),
      t(60, 880, 640, 'A daily moisturiser with a\nsoft-focus finish. 50 ml.', 30, 'Manrope', '#0b0b0e', { lineHeight: 1.35 }),
      r(780, 812, 230, 66, '#0b0b0e', { rx: 33 }),
      t(780, 830, 230, '€38 — ADD', 22, 'Manrope', '#f4efe5', { weight: 800, align: 'center' }),
      t(60, 1010, 700, 'VEGAN / FRAGRANCE FREE / REFILLABLE', 18, 'DM Mono', '#0b0b0e', { letterSpacing: 2, opacity: 0.65 }),
    ],
  },
  {
    id: 'project-brief-doc',
    title: 'Project Brief',
    category: 'Document',
    blurb: 'A polished A4-style project brief with editorial hierarchy and clear sections.',
    width: 1240,
    height: 1754,
    background: '#fbfaf6',
    palette: ['#fbfaf6', '#0b0b0e', '#ff6a3d', '#b9472f'],
    elements: [
      r(0, 0, 1240, 26, '#ff6a3d'),
      t(90, 90, 620, 'MYRIAD STUDIO / DOCUMENT 01', 22, 'DM Mono', '#0b0b0e', { letterSpacing: 3 }),
      t(86, 140, 760, 'Project\nBrief.', 148, 'Playfair Display', '#0b0b0e', { weight: 600, lineHeight: 0.9 }),
      t(860, 90, 290, 'ISSUED\n19 DEC 2026', 22, 'DM Mono', '#0b0b0e', { align: 'right', lineHeight: 1.5 }),
      l(90, 500, 1060, 0, '#0b0b0e', { strokeWidth: 3 }),
      t(90, 540, 480, '01 — OBJECTIVE', 20, 'DM Mono', '#b9472f', { letterSpacing: 2 }),
      t(90, 590, 490, 'Design a calm, confident identity\nsystem that can flex from a\nbusiness card to a billboard\nwithout losing its voice.', 30, 'Manrope', '#0b0b0e', { lineHeight: 1.35 }),
      t(650, 540, 480, '02 — PRINCIPLES', 20, 'DM Mono', '#b9472f', { letterSpacing: 2 }),
      t(650, 590, 500, 'Clarity over decoration.\nContrast with purpose.\nOne bold idea per surface.\nMake it useful before\nmaking it beautiful.', 30, 'Manrope', '#0b0b0e', { lineHeight: 1.35 }),
      l(90, 970, 1060, 0, '#0b0b0e', { opacity: 0.3 }),
      t(90, 1010, 480, '03 — DELIVERABLES', 20, 'DM Mono', '#b9472f', { letterSpacing: 2 }),
      t(90, 1060, 1060, '01   Brand strategy & positioning\n02   Logo suite and usage rules\n03   Colour, type and layout system\n04   Launch campaign toolkit', 28, 'Manrope', '#0b0b0e', { lineHeight: 1.9 }),
      l(90, 1350, 1060, 0, '#0b0b0e', { opacity: 0.3 }),
      t(90, 1390, 480, '04 — TIMELINE', 20, 'DM Mono', '#b9472f', { letterSpacing: 2 }),
      t(90, 1440, 1060, 'WEEK 01–02   Discovery & strategy\nWEEK 03–05   Identity system\nWEEK 06      Handover & launch', 28, 'Manrope', '#0b0b0e', { lineHeight: 1.9 }),
      t(90, 1650, 700, 'CONFIDENTIAL / MYRIAD PIXELFORGE', 18, 'DM Mono', '#0b0b0e', { letterSpacing: 2, opacity: 0.55 }),
      t(890, 1650, 260, 'PAGE 01 / 01', 18, 'DM Mono', '#0b0b0e', { align: 'right', letterSpacing: 2 }),
    ],
  },
  {
    id: 'taste-is-attention-quote',
    title: 'Taste Is Attention',
    category: 'Social graphic',
    blurb: 'A deep-blue quote card with an italic serif statement and citrus accents.',
    width: 1080,
    height: 1080,
    background: '#101a46',
    palette: ['#101a46', '#f4efe5', '#ff6a3d', '#d7ff4f'],
    elements: [
      t(56, 20, 400, '“', 300, 'Playfair Display', '#ff6a3d'),
      t(90, 240, 900, 'Taste is just\nattention,\nrepeated.', 130, 'Playfair Display', '#f4efe5', { weight: 600, italic: true, lineHeight: 0.98 }),
      l(90, 760, 120, 0, '#d7ff4f', { strokeWidth: 5 }),
      t(90, 800, 600, 'ROWAN VALE', 28, 'DM Mono', '#d7ff4f', { letterSpacing: 3 }),
      t(90, 845, 720, 'Creative Director, Myriad Studio', 26, 'Manrope', '#f4efe5', { opacity: 0.8 }),
      e(820, 820, 140, 140, '#ff6a3d'),
      e(850, 850, 80, 80, '#d7ff4f'),
      t(90, 980, 700, 'NOTES ON MAKING / NO. 014', 20, 'DM Mono', '#f4efe5', { opacity: 0.55, letterSpacing: 2 }),
    ],
  },
  {
    id: 'live-tonight-story',
    title: 'Live Tonight',
    category: 'Instagram story',
    blurb: 'An electric-blue event story with playful planets and loud, stacked type.',
    width: 1080,
    height: 1920,
    background: '#4d7cff',
    palette: ['#4d7cff', '#0b0b0e', '#f4efe5', '#d7ff4f', '#ff6a3d'],
    elements: [
      e(580, 1180, 660, 660, '#d7ff4f'),
      e(650, 150, 450, 450, '#ff6a3d'),
      e(790, 290, 170, 170, '#0b0b0e'),
      t(70, 80, 700, 'MYRIAD SESSIONS / LIVE', 24, 'DM Mono', '#0b0b0e', { letterSpacing: 3 }),
      t(56, 330, 990, 'LIVE\nTONIGHT', 252, 'Syne', '#f4efe5', { weight: 800, lineHeight: 0.84, letterSpacing: -8 }),
      t(70, 930, 800, 'An evening of live type,\nprojections and modular sound.', 40, 'Manrope', '#0b0b0e', { weight: 600, lineHeight: 1.3 }),
      r(70, 1230, 560, 100, '#0b0b0e', { rx: 50 }),
      t(70, 1258, 560, 'DOORS 20:00 / FREE', 28, 'DM Mono', '#d7ff4f', { align: 'center', letterSpacing: 2 }),
      t(70, 1630, 800, 'THE FOUNDRY / HALL B\nMYRIAD.STUDIO/LIVE', 30, 'DM Mono', '#0b0b0e', { lineHeight: 1.6, letterSpacing: 1 }),
      t(70, 1810, 800, 'SWIPE UP TO SAVE A SEAT', 22, 'DM Mono', '#f4efe5', { letterSpacing: 2 }),
    ],
  },
  ...EXTRA_TEMPLATES,
];

export const TEMPLATE_CATEGORIES: ('All' | TemplateCategory)[] = [
  'All',
  'Instagram post',
  'Instagram story',
  'YouTube thumbnail',
  'YouTube banner',
  'Logo',
  'Poster',
  'Flyer',
  'Presentation',
  'Business card',
  'Advertisement',
  'Social graphic',
  'Website banner',
  'Product graphic',
  'Document',
];

export function getTemplate(id: string | null | undefined): TemplateDef | undefined {
  return TEMPLATES.find((template) => template.id === id);
}

export function templatesByCategory(category: 'All' | TemplateCategory): TemplateDef[] {
  return category === 'All' ? TEMPLATES : TEMPLATES.filter((template) => template.category === category);
}

/** Ordered paint stack for SVG previews and Fabric materialisation. */
export function orderedElements(template: TemplateDef): TemplateElement[] {
  return template.elements;
}

export function hexToRgba(hex: string, alpha = 1): string {
  if (!hex || !hex.startsWith('#')) return hex;
  let value = hex.slice(1);
  if (value.length === 3) value = value.split('').map((c) => c + c).join('');
  const num = Number.parseInt(value, 16);
  if (Number.isNaN(num)) return hex;
  const rr = (num >> 16) & 255;
  const gg = (num >> 8) & 255;
  const bb = num & 255;
  return `rgba(${rr}, ${gg}, ${bb}, ${alpha})`;
}
