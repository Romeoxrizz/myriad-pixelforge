import { GIFEncoder, applyPalette, quantize } from 'gifenc';

/** One RGBA frame. `data` holds width × height × 4 bytes (row-major, top to bottom). */
export interface GifFrame {
  data: Uint8ClampedArray | Uint8Array;
  width: number;
  height: number;
}

export interface GifOptions {
  /** Delay between frames in milliseconds (default 500). GIF stores it in 1/100 s steps. */
  delayMs?: number;
  /** 0 = loop forever (default), -1 = play once, n = repeat n extra times. A single frame never loops. */
  repeat?: number;
  /** Palette size, 2–256 (default 256). */
  maxColors?: number;
}

/** Longest edge, in pixels, of the frames PIXELFORGE renders for GIF export. */
export const GIF_MAX_EDGE = 720;
export const GIF_MIN_DELAY = 20;
export const GIF_MAX_DELAY = 60_000;

function rgbaView(data: Uint8ClampedArray | Uint8Array, pixels: number): Uint8Array {
  if (data instanceof Uint8Array) return data.length === pixels * 4 ? data : data.subarray(0, pixels * 4);
  return new Uint8Array(data.buffer, data.byteOffset, pixels * 4);
}

/**
 * Encode RGBA frames into an animated GIF (GIF89a) using a shared 256-colour palette taken from the
 * first frame. Pure JavaScript: the same function runs in the browser and in Node tests.
 *
 * Throws a plain-language Error when there are no frames, when sizes differ, or when a frame's buffer
 * is smaller than its dimensions promise.
 */
export function encodeGif(frames: GifFrame[], options: GifOptions = {}): Uint8Array {
  if (!Array.isArray(frames) || frames.length === 0) {
    throw new Error('Add at least one frame before encoding a GIF.');
  }
  const width = Math.round(Number(frames[0].width));
  const height = Math.round(Number(frames[0].height));
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) {
    throw new Error('GIF frames need a positive width and height.');
  }
  const pixels = width * height;
  frames.forEach((frame, index) => {
    if (Math.round(Number(frame.width)) !== width || Math.round(Number(frame.height)) !== height) {
      throw new Error(`Frame ${index + 1} is a different size from frame 1. Every GIF frame must match.`);
    }
    if (!frame.data || frame.data.length < pixels * 4) {
      throw new Error(`Frame ${index + 1} has fewer pixels than its size promises.`);
    }
  });

  const delay = Math.round(Math.min(GIF_MAX_DELAY, Math.max(GIF_MIN_DELAY, Number.isFinite(options.delayMs) ? Number(options.delayMs) : 500)));
  const maxColors = Math.min(256, Math.max(2, Math.round(Number.isFinite(options.maxColors) ? Number(options.maxColors) : 256)));
  const repeat = frames.length === 1 ? -1 : Number.isFinite(options.repeat) ? Math.round(Number(options.repeat)) : 0;

  const gif = GIFEncoder();
  // One palette from the first frame keeps colours stable across pages and avoids a local colour table per frame.
  const palette = quantize(rgbaView(frames[0].data, pixels), maxColors, { format: 'rgb565' });
  frames.forEach((frame, index) => {
    const indexed = applyPalette(rgbaView(frame.data, pixels), palette, 'rgb565');
    gif.writeFrame(
      indexed,
      width,
      height,
      index === 0 ? { palette, delay, repeat } : { delay },
    );
  });
  gif.finish();
  return gif.bytes();
}

/** Frame delay recorded in a GIF for a given milliseconds value, in 1/100 s. Exposed for the UI summary. */
export function gifDelayCentiseconds(delayMs: number): number {
  const ms = Math.min(GIF_MAX_DELAY, Math.max(GIF_MIN_DELAY, Number.isFinite(delayMs) ? delayMs : 500));
  return Math.round(ms / 10);
}
