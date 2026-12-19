import type { TemplateElement } from './templates';

/** Tiny builders used to describe templates as plain, serialisable shapes. */
export const r = (x: number, y: number, w: number, h: number, fill: string, extra: Partial<TemplateElement> = {}): TemplateElement => ({
  type: 'rect',
  x,
  y,
  w,
  h,
  fill,
  ...extra,
});

export const e = (x: number, y: number, w: number, h: number, fill: string, extra: Partial<TemplateElement> = {}): TemplateElement => ({
  type: 'ellipse',
  x,
  y,
  w,
  h,
  fill,
  ...extra,
});

export const l = (x: number, y: number, w: number, h: number, stroke: string, extra: Partial<TemplateElement> = {}): TemplateElement => ({
  type: 'line',
  x,
  y,
  w,
  h,
  stroke,
  strokeWidth: 2,
  ...extra,
});

export const t = (
  x: number,
  y: number,
  w: number,
  text: string,
  size: number,
  font: string,
  fill: string,
  extra: Partial<TemplateElement> = {},
): TemplateElement => ({ type: 'text', x, y, w, h: size, text, font, size, fill, weight: 500, ...extra });
