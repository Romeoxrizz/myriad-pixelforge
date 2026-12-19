#!/usr/bin/env node
/**
 * Builds the artwork used in the README from the app's own code and data:
 *   docs/assets/banner.svg        — title banner
 *   docs/assets/templates.svg     — eight real templates rendered with <TemplateArt>
 *   docs/assets/asset-studio.svg  — real output of the QR / pattern / gradient / palette generators
 *
 * Run with `npm run art` (plain Node, no browser). SVGs are always written. If `@resvg/resvg-js` is
 * available (installed locally or via the RESVG_MODULE environment variable pointing at its index.js)
 * matching .png files are rasterised too — those are what the README embeds.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'docs', 'assets');
const SANS = "'Liberation Sans', 'DejaVu Sans', Arial, Helvetica, sans-serif";
const MONO = "'Liberation Mono', 'DejaVu Sans Mono', ui-monospace, monospace";
const INK = '#0b0b0e';
const PAPER = '#f4efe5';
const ORANGE = '#ff6a3d';
const LIME = '#d7ff4f';

const esc = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const svgDoc = (w, h, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;

/** Monospace pill: width is exact because every glyph in Liberation Mono is 0.6 em. */
function chip(x, y, label, size, height, fill, ink, outline = false) {
  const pad = Math.round(size * 1.1);
  const width = Math.round(label.length * size * 0.6 + pad * 2);
  const pill = outline
    ? `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${height / 2}" fill="none" stroke="${PAPER}" stroke-opacity="0.38" stroke-width="1.5"/>`
    : `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${height / 2}" fill="${fill}"/>`;
  const text = `<text x="${x + width / 2}" y="${y + height / 2 + size * 0.36}" text-anchor="middle" font-family="${MONO}" font-size="${size}" font-weight="700" letter-spacing="1" fill="${ink}">${esc(label)}</text>`;
  return { markup: pill + text, width };
}

/* ------------------------------------------------------------------ banner */

function bannerSvg() {
  const x0 = 72;
  const chipY = 452;
  const chipH = 44;
  const c1 = chip(x0, chipY, 'DESIGN + PHOTO LAB', 16, chipH, PAPER, INK);
  const c2 = chip(x0 + c1.width + 10, chipY, 'BRING YOUR OWN AI', 16, chipH, LIME, INK);
  const c3 = chip(x0 + c1.width + c2.width + 20, chipY, 'GIF · SVG · PDF EXPORT', 16, chipH, '', PAPER, true);
  const body = `
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#15151c"/><stop offset="1" stop-color="${INK}"/>
    </linearGradient>
    <pattern id="dots" width="26" height="26" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1.3" fill="${PAPER}" opacity="0.13"/>
    </pattern>
  </defs>
  <rect width="1280" height="560" fill="url(#bg)"/>
  <rect x="740" width="540" height="560" fill="url(#dots)"/>
  <circle cx="1112" cy="166" r="246" fill="${ORANGE}"/>
  <circle cx="1112" cy="166" r="246" fill="none" stroke="${INK}" stroke-opacity="0.16" stroke-width="2"/>
  <circle cx="1112" cy="166" r="160" fill="none" stroke="${PAPER}" stroke-opacity="0.22" stroke-width="2"/>
  <rect x="1004" y="392" width="150" height="150" rx="32" fill="${LIME}" transform="rotate(16 1079 467)"/>
  <rect x="884" y="66" width="78" height="78" rx="20" fill="${PAPER}" transform="rotate(-12 923 105)"/>
  <circle cx="1218" cy="398" r="20" fill="#4d7cff"/>
  <circle cx="946" cy="440" r="9" fill="${PAPER}"/>
  <text x="${x0}" y="100" font-family="${MONO}" font-size="19" font-weight="700" letter-spacing="3" fill="${ORANGE}">LOCAL-FIRST CREATIVE STUDIO · MIT LICENCE</text>
  <text x="${x0 - 4}" y="252" font-family="${SANS}" font-size="124" font-weight="700" letter-spacing="-4" fill="${PAPER}">MYRIAD</text>
  <text x="${x0 - 4}" y="374" font-family="${SANS}" font-size="124" font-weight="700" letter-spacing="-4" fill="${PAPER}">PIXELFORGE</text>
  <text x="${x0}" y="424" font-family="${SANS}" font-size="25" fill="${PAPER}" fill-opacity="0.86">Your imagination. Your canvas. Your creative universe.</text>
  ${c1.markup}${c2.markup}${c3.markup}
  <text x="${x0}" y="536" font-family="${MONO}" font-size="15" font-weight="700" letter-spacing="2.5" fill="${LIME}">CREATED BY UDIT VASHISHT</text>
  <text x="1208" y="536" text-anchor="end" font-family="${MONO}" font-size="14" letter-spacing="1.5" fill="${PAPER}" fill-opacity="0.6">DESIGN · PHOTO · AI · EXPORT</text>`;
  return svgDoc(1280, 560, body);
}

/* ------------------------------------------------------------------ template contact sheet */

function innerOf(markup) {
  const open = markup.indexOf('>');
  const close = markup.lastIndexOf('</svg>');
  return markup.slice(open + 1, close);
}

function templatesSvg(templates, TemplateArt) {
  const picks = [
    'ember-poster',
    'new-drop-instagram',
    'slow-mornings-story',
    'build-in-public-thumbnail',
    'atelier-flyer',
    'new-standard-deck',
    'aura-product-card',
    'monogram-logo',
  ].map((id) => templates.find((item) => item.id === id)).filter(Boolean);
  const W = 1280;
  const H = 752;
  const pad = 56;
  const gap = 18;
  const top = 128;
  const cols = 4;
  const cellW = Math.floor((W - pad * 2 - gap * (cols - 1)) / cols);
  const cellH = 270;
  const clips = [];
  const tiles = picks.map((tpl, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const x = pad + col * (cellW + gap);
    const y = top + row * (cellH + gap);
    const art = renderToStaticMarkup(createElement(TemplateArt, { template: tpl }));
    clips.push(`<clipPath id="c${index}"><rect x="${x}" y="${y}" width="${cellW}" height="${cellH}" rx="14"/></clipPath>`);
    const label = `${tpl.title} · ${tpl.category}`;
    const chipW = Math.round(label.length * 11 * 0.6 + 18);
    return `<g clip-path="url(#c${index})">
      <rect x="${x}" y="${y}" width="${cellW}" height="${cellH}" fill="#14141a"/>
      <svg x="${x}" y="${y}" width="${cellW}" height="${cellH}" viewBox="0 0 ${tpl.width} ${tpl.height}" preserveAspectRatio="xMidYMid meet">${innerOf(art)}</svg>
    </g>
    <rect x="${x + 10}" y="${y + cellH - 34}" width="${chipW}" height="24" rx="8" fill="${INK}" fill-opacity="0.82"/>
    <text x="${x + 19}" y="${y + cellH - 17.5}" font-family="${MONO}" font-size="11" fill="${PAPER}">${esc(label)}</text>`;
  });
  const rowBottom = top + 2 * cellH + gap;
  const body = `
  <defs>${clips.join('')}</defs>
  <rect width="${W}" height="${H}" fill="${INK}"/>
  <text x="${pad}" y="50" font-family="${MONO}" font-size="16" font-weight="700" letter-spacing="3" fill="${ORANGE}">TEMPLATE LIBRARY</text>
  <text x="${pad - 2}" y="96" font-family="${SANS}" font-size="36" font-weight="700" fill="${PAPER}">${templates.length} handcrafted starts across 14 categories</text>
  <text x="${W - pad}" y="96" text-anchor="end" font-family="${MONO}" font-size="14" fill="${LIME}" letter-spacing="1">+ SEEDED BATCHES</text>
  ${tiles.join('\n')}
  <line x1="${pad}" y1="${rowBottom + 26}" x2="${W - pad}" y2="${rowBottom + 26}" stroke="${PAPER}" stroke-opacity="0.14" stroke-width="1"/>
  <text x="${pad}" y="${rowBottom + 58}" font-family="${MONO}" font-size="14" font-weight="700" letter-spacing="2.5" fill="${LIME}">CREATED BY UDIT VASHISHT</text>
  <text x="${W - pad}" y="${rowBottom + 58}" text-anchor="end" font-family="${MONO}" font-size="13" fill="${PAPER}" fill-opacity="0.62">Original vector artwork · every layer stays editable</text>`;
  return svgDoc(W, H, body);
}

/* ------------------------------------------------------------------ asset studio sheet */

function assetStudioSvg(generators, colors) {
  const W = 1280;
  const H = 576;
  const pad = 56;
  const qrBox = 224;
  const qr = generators.qrSvg('https://example.com', { level: 'M', cellSize: 8, margin: 3, dark: '#0b0b0e', light: '#ffffff' });

  const patternSpecs = [
    ['dots', '#ff6a3d', '#0b0b0e'],
    ['diagonal', '#d7ff4f', '#143d2b'],
    ['rings', '#f4efe5', '#2a1340'],
    ['waves', '#4d7cff', '#0b1026'],
    ['checks', '#0b0b0e', '#f6c9c0'],
    ['confetti', '#ff6a3d', '#f4efe5'],
  ];
  const tile = 102;
  const tileGap = 10;
  const gridX = 368;
  const gridY = 186;
  const patternClips = [];
  const patternTiles = patternSpecs
    .map(([kind, fg, bg], index) => {
      const x = gridX + (index % 3) * (tile + tileGap);
      const y = gridY + Math.floor(index / 3) * (tile + tileGap);
      // Each standalone pattern SVG uses id="pf"; make the ids unique when several share one document.
      const art = generators
        .patternSvg(kind, { fg, bg, scale: 1.2, size: tile })
        .replaceAll('id="pf"', `id="pf${index}"`)
        .replaceAll('url(#pf)', `url(#pf${index})`);
      patternClips.push(`<clipPath id="pt${index}"><rect x="${x}" y="${y}" width="${tile}" height="${tile}" rx="14"/></clipPath>`);
      return `<g clip-path="url(#pt${index})"><svg x="${x}" y="${y}" width="${tile}" height="${tile}" viewBox="0 0 ${tile} ${tile}">${innerOf(art)}</svg></g>`;
    })
    .join('\n');

  const gradX = 750;
  const gradW = 462;
  const grad = generators.gradientSvg(
    { kind: 'linear', angle: 120, stops: [{ color: '#ff6a3d', position: 0 }, { color: '#8f3bdf', position: 52 }, { color: '#1637d8', position: 100 }] },
    gradW,
    104,
  );
  const palette = colors.harmonyColors('#4d7cff', 'triadic');
  const swatchW = gradW / palette.length;
  const swatches = palette
    .map((color, index) => `<rect x="${(gradX + index * swatchW).toFixed(1)}" y="316" width="${(swatchW + 1).toFixed(1)}" height="66" fill="${color}"/>`)
    .join('');
  const swatchLabels = palette
    .map((color, index) => `<text x="${(gradX + index * swatchW + swatchW / 2).toFixed(1)}" y="400" text-anchor="middle" font-family="${MONO}" font-size="11" fill="${PAPER}" fill-opacity="0.72">${color}</text>`)
    .join('');

  const body = `
  <defs>
    <clipPath id="qrclip"><rect x="${pad}" y="186" width="${qrBox}" height="${qrBox}" rx="18"/></clipPath>
    <clipPath id="gradclip"><rect x="${gradX}" y="186" width="${gradW}" height="104" rx="16"/></clipPath>
    <clipPath id="palclip"><rect x="${gradX}" y="316" width="${gradW}" height="66" rx="14"/></clipPath>
    ${patternClips.join('')}
  </defs>
  <rect width="${W}" height="${H}" fill="${INK}"/>
  <text x="${pad}" y="50" font-family="${MONO}" font-size="16" font-weight="700" letter-spacing="3" fill="${ORANGE}">ASSET STUDIO</text>
  <text x="${pad - 2}" y="94" font-family="${SANS}" font-size="34" font-weight="700" fill="${PAPER}">QR codes, patterns, gradients and palettes</text>
  <text x="${pad}" y="128" font-family="${SANS}" font-size="19" fill="${PAPER}" fill-opacity="0.7">Generated offline in your browser, then dropped straight onto the canvas — crisp SVG and PNG output, no account needed.</text>

  <rect x="${pad}" y="186" width="${qrBox}" height="${qrBox}" rx="18" fill="#ffffff"/>
  <g clip-path="url(#qrclip)"><svg x="${pad}" y="186" width="${qrBox}" height="${qrBox}" viewBox="0 0 ${qrBox} ${qrBox}" preserveAspectRatio="xMidYMid meet">${innerOf(qr)}</svg></g>
  <text x="${pad}" y="440" font-family="${MONO}" font-size="14" font-weight="700" letter-spacing="2" fill="${LIME}">QR CODES</text>
  <text x="${pad}" y="462" font-family="${SANS}" font-size="14" fill="${PAPER}" fill-opacity="0.62">Any link or text · four error-recovery levels</text>

  ${patternTiles}
  <text x="${gridX}" y="440" font-family="${MONO}" font-size="14" font-weight="700" letter-spacing="2" fill="${LIME}">PATTERNS</text>
  <text x="${gridX}" y="462" font-family="${SANS}" font-size="14" fill="${PAPER}" fill-opacity="0.62">12 seamless SVG tiles · custom colours &amp; scale</text>

  <g clip-path="url(#gradclip)"><svg x="${gradX}" y="186" width="${gradW}" height="104" viewBox="0 0 ${gradW} 104" preserveAspectRatio="none">${innerOf(grad)}</svg></g>
  <g clip-path="url(#palclip)">${swatches}</g>
  ${swatchLabels}
  <text x="${gradX}" y="440" font-family="${MONO}" font-size="14" font-weight="700" letter-spacing="2" fill="${LIME}">GRADIENTS &amp; PALETTES</text>
  <text x="${gradX}" y="462" font-family="${SANS}" font-size="14" fill="${PAPER}" fill-opacity="0.62">Linear &amp; radial fades · colour harmonies with WCAG contrast</text>

  <line x1="${pad}" y1="${H - 70}" x2="${W - pad}" y2="${H - 70}" stroke="${PAPER}" stroke-opacity="0.14" stroke-width="1"/>
  <text x="${pad}" y="${H - 38}" font-family="${MONO}" font-size="14" font-weight="700" letter-spacing="2.5" fill="${LIME}">CREATED BY UDIT VASHISHT</text>
  <text x="${W - pad}" y="${H - 38}" text-anchor="end" font-family="${MONO}" font-size="13" fill="${PAPER}" fill-opacity="0.62">Also inside: barcodes (Code 128 · EAN · UPC · ITF-14)</text>`;
  return svgDoc(W, H, body);
}

/* ------------------------------------------------------------------ main */

async function main() {
  await mkdir(outDir, { recursive: true });
  const server = await createServer({ root, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
  let templatesMod;
  let generators;
  let colors;
  try {
    templatesMod = await server.ssrLoadModule('/src/lib/templates.ts');
    const artMod = await server.ssrLoadModule('/src/components/TemplateArt.tsx');
    generators = await server.ssrLoadModule('/src/lib/asset-generators.ts');
    colors = await server.ssrLoadModule('/src/lib/color-tools.ts');
    const sheets = {
      banner: bannerSvg(),
      templates: templatesSvg(templatesMod.TEMPLATES, artMod.TemplateArt),
      'asset-studio': assetStudioSvg(generators, colors),
    };
    let resvg = null;
    try {
      const require = createRequire(import.meta.url);
      const modulePath = process.env.RESVG_MODULE || '@resvg/resvg-js';
      resvg = require(modulePath);
    } catch {
      console.warn('resvg not available — writing SVG only (set RESVG_MODULE to rasterise PNGs).');
    }
    for (const [name, svg] of Object.entries(sheets)) {
      await writeFile(join(outDir, `${name}.svg`), `${svg}\n`, 'utf8');
      if (resvg) {
        const png = new resvg.Resvg(svg, {
          fitTo: { mode: 'width', value: Number(/width="(\d+)"/.exec(svg)?.[1] ?? 1280) },
          font: { loadSystemFonts: true, defaultFontFamily: 'Liberation Sans' },
        })
          .render()
          .asPng();
        await writeFile(join(outDir, `${name}.png`), png);
        console.log(`${name}: ${svg.length} B SVG → ${png.length} B PNG`);
      } else {
        console.log(`${name}: ${svg.length} B SVG`);
      }
    }
  } finally {
    await server.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
