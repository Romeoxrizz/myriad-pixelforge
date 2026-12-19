import { describe, expect, it } from 'vitest';
import { GIF_MAX_DELAY, GIF_MIN_DELAY, encodeGif, gifDelayCentiseconds, type GifFrame } from './gif';

function solidFrame(width: number, height: number, r: number, g: number, b: number): GifFrame {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    data[i * 4] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = 255;
  }
  return { data, width, height };
}

function text(bytes: Uint8Array): string {
  return Array.from(bytes, (value) => String.fromCharCode(value)).join('');
}

describe('encodeGif', () => {
  it('writes a GIF89a file with the frame size in the logical screen descriptor', () => {
    const bytes = encodeGif([solidFrame(3, 2, 255, 0, 0)]);
    expect(text(bytes.subarray(0, 6))).toBe('GIF89a');
    // Logical screen width and height are little-endian 16-bit values at bytes 6..9.
    expect(bytes[6] | (bytes[7] << 8)).toBe(3);
    expect(bytes[8] | (bytes[9] << 8)).toBe(2);
    // Ends with the GIF trailer byte.
    expect(bytes[bytes.length - 1]).toBe(0x3b);
  });

  it('encodes several frames and adds the loop extension for animation', () => {
    const frames = [solidFrame(4, 4, 255, 0, 0), solidFrame(4, 4, 0, 255, 0), solidFrame(4, 4, 0, 0, 255)];
    const bytes = encodeGif(frames, { delayMs: 250 });
    const body = text(bytes);
    expect(body).toContain('NETSCAPE2.0');
    // One image descriptor (0x2C) per frame; the only other 0x2C bytes could be inside LZW data, so count
    // graphic control extensions (0x21 0xF9) instead, which are unambiguous.
    const gce = bytes.reduce((count, value, index) => (value === 0x21 && bytes[index + 1] === 0xf9 ? count + 1 : count), 0);
    expect(gce).toBe(3);
    // Delay is in centiseconds: 250 ms -> 25 -> 0x19 0x00 inside each graphic control extension.
    expect(bytes.some((value, index) => value === 0x21 && bytes[index + 1] === 0xf9 && bytes[index + 4] === 25 && bytes[index + 5] === 0)).toBe(true);
  });

  it('does not add a loop extension for a single frame', () => {
    const bytes = encodeGif([solidFrame(2, 2, 10, 20, 30)]);
    expect(text(bytes)).not.toContain('NETSCAPE2.0');
  });

  it('clamps the frame delay to a sane range', () => {
    expect(gifDelayCentiseconds(GIF_MIN_DELAY / 4)).toBe(2);
    expect(gifDelayCentiseconds(GIF_MAX_DELAY * 10)).toBe(GIF_MAX_DELAY / 10);
    expect(gifDelayCentiseconds(Number.NaN)).toBe(50);
    expect(gifDelayCentiseconds(1000)).toBe(100);
  });

  it('produces different bytes for different images of the same size', () => {
    const red = encodeGif([solidFrame(4, 4, 255, 0, 0)]);
    const blue = encodeGif([solidFrame(4, 4, 0, 0, 255)]);
    expect(Array.from(red)).not.toEqual(Array.from(blue));
  });

  it('rejects empty input, mismatched sizes and short buffers with plain-language errors', () => {
    expect(() => encodeGif([])).toThrow(/at least one frame/i);
    expect(() => encodeGif([solidFrame(4, 4, 0, 0, 0), solidFrame(4, 3, 0, 0, 0)])).toThrow(/different size/i);
    expect(() => encodeGif([{ data: new Uint8Array(8), width: 4, height: 4 }])).toThrow(/fewer pixels/i);
    expect(() => encodeGif([{ data: new Uint8Array(0), width: 0, height: 0 }])).toThrow(/positive width and height/i);
  });

  it('accepts Uint8Array frames as well as Uint8ClampedArray', () => {
    const data = new Uint8Array(2 * 2 * 4).fill(200);
    const bytes = encodeGif([{ data, width: 2, height: 2 }]);
    expect(text(bytes.subarray(0, 6))).toBe('GIF89a');
  });
});
