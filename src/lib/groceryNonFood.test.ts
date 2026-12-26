import { describe, expect, it } from 'vitest';
import { normGroceryData } from './grocery.js';
import { normGroceryItem, validGroceryItem } from '../shared/grocery.js';
import type { GroceryItem } from '../types.ts';

// Brief grocery-not-food: `nonFood` is an optional key written only as `true`; absent means food. No migration.
const base = { id: 'soap', n: 'Dish soap', store: '', qty: 1, cents: null, every: true, out: false };

describe('nonFood on a grocery item', () => {
  it('the cleaner keeps true and drops anything else', () => {
    expect(normGroceryItem({ ...base, nonFood: true })).toMatchObject({ nonFood: true });
    for (const bad of [false, 'true', 1, null, {}]) expect('nonFood' in normGroceryItem({ ...base, nonFood: bad })!).toBe(false);
    expect('nonFood' in normGroceryItem(base)!).toBe(false);
  });
  it('the validator accepts the key only as true', () => {
    expect(validGroceryItem({ ...base, nonFood: true })).toBe(true);
    expect(validGroceryItem(base)).toBe(true);
    for (const bad of [false, 'true', 1, null]) expect(validGroceryItem({ ...base, nonFood: bad })).toBe(false);
  });
  it('survives a backup round trip (JSON out, cleaned back in) next to items without it', () => {
    const items: GroceryItem[] = [{ ...base, nonFood: true }, { ...base, id: 'rice', n: 'Rice' }];
    const back = normGroceryData(JSON.parse(JSON.stringify({ stores: [], items, months: {} })));
    expect(back!.items.find(i => i.id === 'soap')?.nonFood).toBe(true);
    expect('nonFood' in back!.items.find(i => i.id === 'rice')!).toBe(false);
  });
});
