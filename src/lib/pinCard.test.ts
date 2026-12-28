import { describe, expect, it } from 'vitest';
import { PIN_LIMIT, staysPinned } from './pinCard.js';

describe('staysPinned', () => {
  it('pins at a normal phone size (about 215px of 812px)', () => {
    expect(staysPinned(215, 812)).toBe(true);
  });
  it('lets the card scroll at 320px wide with 200% text (about 423px of 700px)', () => {
    expect(staysPinned(423, 700)).toBe(false);
  });
  it('lets the card scroll on a short landscape phone (215px of 375px)', () => {
    expect(staysPinned(215, 375)).toBe(false);
  });
  it('is pinned at exactly the limit and free just over it', () => {
    expect(staysPinned(400 * PIN_LIMIT, 400)).toBe(true);
    expect(staysPinned(400 * PIN_LIMIT + 1, 400)).toBe(false);
  });
  it('keeps the card pinned when the screen height is unknown', () => {
    expect(staysPinned(300, 0)).toBe(true);
    expect(staysPinned(300, Number.NaN)).toBe(true);
  });
});
