import { FONT_FAMILIES } from '../lib/presets';
import type { TemplateElement } from '../lib/templates';
import type { BrandKit, EditorSnapshot } from './types';

export interface AiConfig {
  provider: string;
  baseUrl: string;
  model: string;
  apiKey: string;
}

export interface AiProviderPreset {
  id: string;
  label: string;
  baseUrl: string;
  modelHint: string;
  needsKey: boolean;
}

export const AI_PROVIDERS: AiProviderPreset[] = [
  { id: 'openai', label: 'OpenAI-compatible', baseUrl: 'https://api.openai.com/v1', modelHint: 'gpt-4.1-mini', needsKey: true },
  { id: 'openrouter', label: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', modelHint: 'openai/gpt-4.1-mini', needsKey: true },
  { id: 'groq', label: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', modelHint: 'llama-3.3-70b-versatile', needsKey: true },
  { id: 'ollama', label: 'Ollama (local)', baseUrl: 'http://localhost:11434/v1', modelHint: 'llama3.2', needsKey: false },
  { id: 'custom', label: 'Custom endpoint', baseUrl: '', modelHint: 'your-model-id', needsKey: false },
];

export interface GeneratedDesign {
  title: string;
  background: string;
  elements: TemplateElement[];
}

export class AiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AiError';
  }
}

export function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, '');
}

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export async function callChat(
  config: AiConfig,
  messages: ChatMessage[],
  options: { maxTokens?: number; temperature?: number; signal?: AbortSignal } = {},
): Promise<string> {
  const baseUrl = normalizeBaseUrl(config.baseUrl);
  const model = config.model.trim();
  if (!baseUrl) throw new AiError('Add an API base URL first.');
  if (!/^https?:\/\//i.test(baseUrl)) throw new AiError('The API base URL must start with http:// or https://.');
  if (!model) throw new AiError('Add a model name first.');
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (config.apiKey.trim()) headers.Authorization = `Bearer ${config.apiKey.trim()}`;
  let response: Response;
  try {
    response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      signal: options.signal,
      body: JSON.stringify({
        model,
        messages,
        temperature: options.temperature ?? 0.7,
        max_tokens: options.maxTokens ?? 2600,
      }),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw new AiError('The request was cancelled.');
    throw new AiError('Could not reach that AI provider. Check the base URL and network, and note that browser (CORS) requests must be allowed by the provider.');
  }
  const raw = await response.text();
  let payload: unknown = null;
  try {
    payload = JSON.parse(raw) as unknown;
  } catch {
    // Non-JSON error pages are handled below.
  }
  if (!response.ok) {
    const message = extractErrorMessage(payload) || raw.slice(0, 240) || `HTTP ${response.status}`;
    throw new AiError(`The AI provider returned ${response.status}: ${message}`);
  }
  const content = extractContent(payload);
  if (!content) throw new AiError('The provider replied without any text content.');
  return content;
}

function extractErrorMessage(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return '';
  const data = payload as { error?: { message?: unknown } | string; message?: unknown };
  if (typeof data.error === 'string') return data.error;
  if (data.error && typeof data.error.message === 'string') return data.error.message;
  if (typeof data.message === 'string') return data.message;
  return '';
}

function extractContent(payload: unknown): string {
  if (!payload || typeof payload !== 'object') return '';
  const data = payload as { choices?: { message?: { content?: unknown } }[] };
  const content = data.choices?.[0]?.message?.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (part && typeof part === 'object' && typeof (part as { text?: unknown }).text === 'string' ? (part as { text: string }).text : ''))
      .join('');
  }
  return '';
}

export function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const candidates: string[] = [];
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  if (fenced) candidates.push(fenced[1].trim());
  candidates.push(trimmed);
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate) as unknown;
    } catch {
      // Try the next shape.
    }
  }
  throw new AiError('The model did not return valid JSON. Try again or choose a stronger model.');
}

const COLOR_RE = /^(#[0-9a-fA-F]{3,8}|rgba?\([\d\s.,%]+\)|hsla?\([\d\s.,%deg]+\)|transparent)$/;
const GRADIENT_RE = /^linear-gradient\(\s*[-\d.]+deg\s*,\s*(?:#[0-9a-fA-F]{3,8}\s+[\d.]+%\s*,\s*){1,5}#[0-9a-fA-F]{3,8}\s+[\d.]+%\s*\)$/i;

function safeColor(value: unknown, fallback: string): string {
  return typeof value === 'string' && COLOR_RE.test(value.trim()) ? value.trim() : fallback;
}

function safeBackground(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (COLOR_RE.test(trimmed) || GRADIENT_RE.test(trimmed)) return trimmed;
  return fallback;
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function cleanText(value: unknown, max = 240): string {
  return typeof value === 'string' ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, max) : '';
}

/**
 * Treat model output as untrusted: whitelist element types, clamp coordinates,
 * restrict colours/fonts, and cap the element count before it touches Fabric.
 */
export function sanitizeGeneratedDesign(raw: unknown, width: number, height: number, brand?: BrandKit): GeneratedDesign {
  if (!raw || typeof raw !== 'object') throw new AiError('The model response was not a design object.');
  const data = raw as Record<string, unknown>;
  const rawElements = Array.isArray(data.elements) ? data.elements.slice(0, 48) : [];
  const maxDim = Math.max(width, height);
  const palette = brand?.colors?.length ? brand.colors : ['#0b0b0e', '#f4efe5', '#ff6a3d', '#d7ff4f'];
  const fallbackFills = palette.filter((c) => COLOR_RE.test(c));
  const elements: TemplateElement[] = [];

  for (const entry of rawElements) {
    if (!entry || typeof entry !== 'object') continue;
    const el = entry as Record<string, unknown>;
    const type = el.type;
    const x = clampNumber(el.x, -width, width * 2, 0);
    const y = clampNumber(el.y, -height, height * 2, 0);
    const w = clampNumber(el.w, 1, width * 2, 100);
    const h = clampNumber(el.h, 0, height * 2, 100);
    if (type === 'text') {
      const text = cleanText(el.text, 500);
      if (!text.trim()) continue;
      const font = typeof el.font === 'string' && FONT_FAMILIES.includes(el.font) ? el.font : brand?.headingFont ?? 'Manrope';
      const align = el.align === 'center' || el.align === 'right' || el.align === 'left' ? el.align : 'left';
      const weight = [400, 500, 600, 700, 800, 900].includes(Number(el.weight)) ? Number(el.weight) : 600;
      elements.push({
        type: 'text',
        x,
        y,
        w: clampNumber(el.w, 40, width * 1.5, width * 0.8),
        h,
        text,
        font,
        size: clampNumber(el.size, 8, Math.max(400, maxDim * 0.6), Math.round(maxDim * 0.08)),
        fill: safeColor(el.fill, fallbackFills[1] ?? '#f4efe5'),
        weight,
        align,
        lineHeight: clampNumber(el.lineHeight, 0.7, 2, 1.05),
        letterSpacing: clampNumber(el.letterSpacing, -0.08 * maxDim, 0.08 * maxDim, 0),
        italic: Boolean(el.italic),
        opacity: clampNumber(el.opacity, 0.05, 1, 1),
      });
    } else if (type === 'rect') {
      elements.push({
        type: 'rect',
        x,
        y,
        w,
        h: clampNumber(el.h, 1, height * 2, 100),
        fill: safeColor(el.fill, fallbackFills[2] ?? '#ff6a3d'),
        rx: clampNumber(el.rx, 0, Math.min(w, h) / 2, 0),
        opacity: clampNumber(el.opacity, 0.05, 1, 1),
      });
    } else if (type === 'ellipse') {
      elements.push({
        type: 'ellipse',
        x,
        y,
        w,
        h: clampNumber(el.h, 1, height * 2, 100),
        fill: safeColor(el.fill, fallbackFills[3] ?? '#d7ff4f'),
        opacity: clampNumber(el.opacity, 0.05, 1, 1),
      });
    } else if (type === 'line') {
      elements.push({
        type: 'line',
        x,
        y,
        w: clampNumber(el.w, -width * 2, width * 2, 100),
        h: clampNumber(el.h, -height * 2, height * 2, 0),
        stroke: safeColor(el.stroke ?? el.fill, fallbackFills[1] ?? '#f4efe5'),
        strokeWidth: clampNumber(el.strokeWidth, 1, Math.max(4, maxDim * 0.05), 2),
        opacity: clampNumber(el.opacity, 0.05, 1, 1),
      });
    }
    if (elements.length >= 28) break;
  }
  if (elements.length === 0) throw new AiError('The model returned a design with no usable elements. Try a more specific prompt.');
  return {
    title: cleanText(data.title, 80).trim() || 'AI concept',
    background: safeBackground(data.background, brand?.colors?.[0] ?? '#0b0b0e'),
    elements,
  };
}

export function buildDesignMessages(
  prompt: string,
  width: number,
  height: number,
  brand?: BrandKit,
  options: { style?: string; purpose?: string } = {},
): ChatMessage[] {
  const palette = brand?.colors?.join(', ') ?? '#0b0b0e, #f4efe5, #ff6a3d, #d7ff4f';
  const fonts = FONT_FAMILIES.join(', ');
  const system = `You are the layout engine inside MYRIAD PIXELFORGE, a graphic design editor.
Return ONE strict JSON object and nothing else. Do not use markdown fences.
The design canvas is exactly ${width} x ${height} pixels. All coordinates are in pixels with origin at the top-left. Elements render in array order (first is furthest back).
Available element shapes:
{"type":"rect","x":0,"y":0,"w":100,"h":100,"fill":"#ff6a3d","rx":16,"opacity":1}
{"type":"ellipse","x":0,"y":0,"w":100,"h":100,"fill":"#d7ff4f","opacity":1}
{"type":"line","x":0,"y":0,"w":300,"h":0,"stroke":"#f4efe5","strokeWidth":3,"opacity":1}
{"type":"text","x":60,"y":80,"w":800,"text":"Headline","font":"Syne","size":120,"fill":"#f4efe5","weight":800,"align":"left","lineHeight":0.95,"letterSpacing":-2,"italic":false,"opacity":1}
Rules:
- Use 7 to 16 elements. Build a deliberate, professional composition with a clear focal point, generous margins (at least 5% of the short edge), and strong typographic hierarchy.
- Text boxes start at x and wrap at w. Keep text inside the canvas and avoid overlapping text with other text. Use short, specific copy from the user's brief; never output lorem ipsum.
- font must be one of: ${fonts}.
- fill/stroke must be hex colours, rgb(), or "transparent". background must be a hex colour or a CSS linear-gradient like "linear-gradient(135deg, #ff8a5b 0%, #4c2a85 100%)".
- Brand palette (prefer these): ${palette}. Heading font suggestion: ${brand?.headingFont ?? 'Syne'}; body font: ${brand?.bodyFont ?? 'Manrope'}.
- Make it look like a senior art director made it: bold scale contrast, restrained palette, clean alignment. Avoid generic centred boxes and clip-art.
- Respond with JSON of this shape: {"title":"Short concept name","background":"#0b0b0e","elements":[...]}.`;
  const user = [
    `Brief: ${prompt.trim()}`,
    options.purpose ? `Format / purpose: ${options.purpose}` : '',
    options.style ? `Visual direction: ${options.style}` : '',
    `Canvas: ${width} x ${height}px.`,
  ]
    .filter(Boolean)
    .join('\n');
  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
}

export async function generateDesign(
  config: AiConfig,
  input: { prompt: string; width: number; height: number; brand?: BrandKit; style?: string; purpose?: string },
  signal?: AbortSignal,
): Promise<GeneratedDesign> {
  const text = await callChat(config, buildDesignMessages(input.prompt, input.width, input.height, input.brand, { style: input.style, purpose: input.purpose }), {
    maxTokens: 3200,
    temperature: 0.75,
    signal,
  });
  return sanitizeGeneratedDesign(extractJson(text), input.width, input.height, input.brand);
}

export async function critiqueDesign(config: AiConfig, snapshot: EditorSnapshot, signal?: AbortSignal): Promise<string> {
  const layerLines = snapshot.layers
    .slice(0, 30)
    .map((layer, index) => `${index + 1}. [${layer.type}] ${layer.name}${layer.visible ? '' : ' (hidden)'}`)
    .join('\n');
  const activeText = snapshot.active?.text ? `Selected text: "${snapshot.active.text.text.slice(0, 200)}"` : '';
  const content = `You are a concise art director reviewing a work-in-progress design in MYRIAD PIXELFORGE.
Canvas: ${snapshot.width} x ${snapshot.height}px. Background: ${snapshot.background}. Brand: ${snapshot.brand.name} — palette ${snapshot.brand.colors.join(', ')}; fonts ${snapshot.brand.headingFont} / ${snapshot.brand.bodyFont}.
Layers (top to bottom):
${layerLines || '(empty canvas)'}
${activeText}
Give practical feedback in plain text, maximum 170 words:
1. One line on what is working.
2. Three specific visual issues or risks (hierarchy, contrast, spacing, alignment, legibility).
3. Three prioritised fixes that can be done with this editor.
Do not invent details that are not in the layer list. If the canvas is empty, say so.`;
  return callChat(
    config,
    [
      { role: 'system', content: 'You are a precise, encouraging design critic. No markdown headings, no filler.' },
      { role: 'user', content },
    ],
    { maxTokens: 600, temperature: 0.5, signal },
  );
}

export interface PaletteSuggestion {
  name: string;
  colors: string[];
  rationale: string;
}

export function sanitizePalette(raw: unknown): PaletteSuggestion {
  if (!raw || typeof raw !== 'object') throw new AiError('The palette response was not valid JSON.');
  const data = raw as Record<string, unknown>;
  const colors = (Array.isArray(data.colors) ? data.colors : [])
    .filter((color): color is string => typeof color === 'string' && /^#[0-9a-fA-F]{6}$/.test(color.trim()))
    .map((color) => color.trim().toUpperCase())
    .slice(0, 6);
  if (colors.length < 3) throw new AiError('The model did not return enough hex colours.');
  return {
    name: cleanText(data.name, 40).trim() || 'Suggested palette',
    colors,
    rationale: cleanText(data.rationale, 300).trim(),
  };
}

export async function suggestPalette(config: AiConfig, brief: string, signal?: AbortSignal): Promise<PaletteSuggestion> {
  const text = await callChat(
    config,
    [
      {
        role: 'system',
        content:
          'You are a colour director. Return only strict JSON: {"name":"...","colors":["#RRGGBB","#RRGGBB","#RRGGBB","#RRGGBB","#RRGGBB"],"rationale":"one or two sentences"}. Five colours, strong hierarchy, accessible contrast, no markdown.',
      },
      { role: 'user', content: `Suggest a five-colour palette for: ${brief.trim() || 'a bold independent design studio'}` },
    ],
    { maxTokens: 350, temperature: 0.8, signal },
  );
  return sanitizePalette(extractJson(text));
}
