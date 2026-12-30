import { describe, expect, it } from 'vitest';
import type { Choice } from './groceryReceipt.js';
import { hasTickable, setAllIncluded } from './receiptBulkTick.js';

const cs: Choice[] = [{ itemId: 'a', include: true }, { itemId: 'b', include: false }, { itemId: null, include: false }];

describe('setAllIncluded', () => {
  it('unticks every item line and leaves a line with no item alone', () => {
    expect(setAllIncluded(cs, false)).toEqual([{ itemId: 'a', include: false }, { itemId: 'b', include: false }, { itemId: null, include: false }]);
  });
  it('ticks every item line and never ticks a line with no item', () => {
    expect(setAllIncluded(cs, true)).toEqual([{ itemId: 'a', include: true }, { itemId: 'b', include: true }, { itemId: null, include: false }]);
  });
  it('returns the same array when nothing would change', () => {
    const all = [{ itemId: 'a', include: true }, { itemId: null, include: false }];
    expect(setAllIncluded(all, true)).toBe(all);
    expect(setAllIncluded([{ itemId: null, include: false }], false)).toEqual([{ itemId: null, include: false }]);
  });
  it('does not change its input', () => {
    const before = JSON.stringify(cs);
    setAllIncluded(cs, false);
    expect(JSON.stringify(cs)).toBe(before);
  });
});

describe('hasTickable', () => {
  it('needs a line with an item', () => {
    expect(hasTickable(cs)).toBe(true);
    expect(hasTickable([{ itemId: null, include: false }])).toBe(false);
    expect(hasTickable([])).toBe(false);
  });
});
