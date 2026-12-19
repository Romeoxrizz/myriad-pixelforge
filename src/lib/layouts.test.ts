import { describe, expect, it } from 'vitest';
import { COLLAGE_LAYOUTS, findCollageLayout } from './layouts';

describe('collage layouts', () => {
  it('every layout has frames inside the artboard with a matching photo count', () => {
    for (const layout of COLLAGE_LAYOUTS) {
      expect(layout.frames.length).toBe(layout.count);
      for (const frame of layout.frames) {
        expect(frame.x).toBeGreaterThanOrEqual(0);
        expect(frame.y).toBeGreaterThanOrEqual(0);
        expect(frame.w).toBeGreaterThan(0.05);
        expect(frame.h).toBeGreaterThan(0.05);
        expect(frame.x + frame.w).toBeLessThanOrEqual(1);
        expect(frame.y + frame.h).toBeLessThanOrEqual(1);
      }
    }
  });

  it('frames never overlap inside a layout', () => {
    for (const layout of COLLAGE_LAYOUTS) {
      for (let i = 0; i < layout.frames.length; i += 1) {
        for (let j = i + 1; j < layout.frames.length; j += 1) {
          const a = layout.frames[i];
          const b = layout.frames[j];
          const overlapX = a.x < b.x + b.w - 0.001 && b.x < a.x + a.w - 0.001;
          const overlapY = a.y < b.y + b.h - 0.001 && b.y < a.y + a.h - 0.001;
          expect(overlapX && overlapY, `${layout.id}: frames ${i} and ${j} overlap`).toBe(false);
        }
      }
    }
  });

  it('layout ids are unique and findable', () => {
    const ids = COLLAGE_LAYOUTS.map((layout) => layout.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(findCollageLayout('quad')?.count).toBe(4);
    expect(findCollageLayout('missing')).toBeUndefined();
  });
});
