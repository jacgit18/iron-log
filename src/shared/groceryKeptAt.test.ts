import { describe, expect, it } from 'vitest';
import { normGroceryItem, validGroceryItem } from './grocery.js';
import { mergeGrocery, normGrocery, normGroceryData } from '../lib/grocery.js';

// Brief grocery-still-have: `keptAt` survives cleaning, the API check, the data file and a merge; anything that is not a day is dropped or refused.
const item = { id: 'a', n: 'Rice', store: 'Aldi', qty: 1, cents: 300, every: true, out: false, keptAt: '2026-09-24' };
const data = { stores: ['Aldi'], items: [item], months: {} };

describe('keptAt', () => {
  it('is kept by the cleaners and the data file, and accepted by the API', () => {
    expect(normGroceryItem(item)).toEqual(item);
    expect(validGroceryItem(item)).toBe(true);
    const file = JSON.parse(JSON.stringify(normGroceryData(data)!));
    expect(normGroceryData(file)!.items[0]!.keptAt).toBe('2026-09-24');
    expect(normGrocery(file).items[0]!.keptAt).toBe('2026-09-24');
  });
  it('comes in with a new item on "Add to my data", and what is here wins', () => {
    expect(mergeGrocery(normGrocery(null), {}, normGroceryData(data)!).grocery.items[0]!.keptAt).toBe('2026-09-24');
    const mine = normGroceryData({ ...data, items: [{ ...item, keptAt: '2026-01-01' }] })!;
    expect(mergeGrocery(mine, {}, normGroceryData(data)!).grocery.items[0]!.keptAt).toBe('2026-01-01');
  });
  it('is refused by the API and dropped by the cleaner when it is not a day', () => {
    for (const keptAt of ['2026-02-30', '2026-9-1', '2026-09-24T10:00', '', 20260924, null]) {
      expect(validGroceryItem({ ...item, keptAt })).toBe(false);
      expect(normGroceryItem({ ...item, keptAt })!.keptAt).toBeUndefined();
    }
  });
});
