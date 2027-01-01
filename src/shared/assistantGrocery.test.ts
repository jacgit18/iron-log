import { describe, expect, it } from 'vitest';
import type { Grocery, GroceryItem, GroceryMonth } from '../types.ts';
import { groceryFacts } from './assistantGrocery.js';

const item = (id: string, extra: Partial<GroceryItem> = {}): GroceryItem => ({ id, n: id, store: 'Aldi', qty: 1, cents: null, every: true, out: false, ...extra });
const month = (lines: GroceryMonth['lines'], extra: Partial<GroceryMonth> = {}): GroceryMonth => ({ lines, pulled: [], ...extra });
const grocery: Grocery = {
  stores: ['Aldi', 'Costco'],
  items: [item('eggs', { cents: 300, note: 'secret note', share: { with: ['sam'] } }), item('milk'), item('beef', { unit: 'lb', cents: 500 }), item('rice', { store: 'Costco' })],
  groups: [{ id: 'g', n: 'Home', people: [{ id: 'sam', n: 'Sam' }], stores: ['Aldi'] }],
};
const months: Record<string, GroceryMonth> = {
  '2026-11': month({ milk: { got: true, cents: 289, at: '2026-11-03T10:00' } }),
  '2027-01': month({
    eggs: { got: true, at: '2027-01-01T12:01' },
    milk: { got: true, at: '2027-01-01T12:02' },
    beef: { got: true, qty: 2, cents: 450, at: '2027-01-01T12:03' },
    rice: { got: true, cents: 1200, at: '2026-12-30T09:00' },
  }, { tax: { Aldi: 40, Bodega: 7 }, payer: { Aldi: 'sam' } }),
};
const ask = (q: Parameters<typeof groceryFacts>[3]) => groceryFacts(grocery, months, '2027-01-01', q);
const boughtOf = (q: Parameters<typeof groceryFacts>[3]) => { const out = ask(q); if (!('bought' in out) || !out.bought) throw new Error('nothing bought'); return out.bought; };

describe('groceryFacts', () => {
  it('says which purchases have a saved price and which have none', () => {
    expect(boughtOf({ store: 'aldi' }).map(b => [b.name, b.priceState, b.lineCost])).toEqual([['beef', 'saved', '$9.00'], ['milk', 'none', undefined], ['eggs', 'saved', '$3.00']]);
  });
  it('gives earlier priced purchases for an item', () => {
    expect(boughtOf({}).find(b => b.name === 'milk')!.past).toEqual([{ month: '2026-11', store: 'Aldi', price: '$2.89 each' }]);
  });
  it('sums the priced items and takes them from a stated total, for the latest ticked only', () => {
    expect(ask({ latest: 3, total: 32.57 })).toMatchObject({ items: 3, pricedItems: 2, unpricedItems: 1, pricedSum: '$12.00', statedTotal: '$32.57', leftAfterPriced: '$20.57', taxRecordedThisMonth: [{ store: 'Aldi', tax: '$0.40' }] });
  });
  it('flags a total smaller than the priced sum', () => {
    expect(ask({ latest: 3, total: 10 })).toMatchObject({ pricedSumIsOverTotalBy: '$2.00' });
  });
  it('counts a purchase closed by Ran out with its own price', () => {
    const g: Grocery = { stores: [], items: [item('oats', { cents: 999 })] };
    const out = groceryFacts(g, { '2027-01': month({ oats: { buys: [{ at: '2027-01-01T08:00', qty: 2, cents: 200 }] } }) }, '2027-01-01', {});
    expect(out).toMatchObject({ items: 1, pricedSum: '$4.00' });
  });
  it('says nothing was bought for an empty month or a store with no purchase', () => {
    expect(ask({ month: '2026-10' })).toEqual({ month: '2026-10', nothingBought: true, latestMonthWithPurchases: '2027-01' });
    expect(ask({ store: 'Whole Foods' })).toEqual({ month: '2027-01', nothingAtStore: true, boughtAtOtherStores: 4 });
  });
  it('filters items with no store as Anywhere', () => {
    const g: Grocery = { stores: [], items: [item('salt', { store: '' })] };
    expect(groceryFacts(g, { '2027-01': month({ salt: { got: true, cents: 99 } }) }, '2027-01-01', { store: 'Anywhere' })).toMatchObject({ pricedSum: '$0.99' });
  });
  it('takes the latest ticks whatever their store, and from last month when this one has none', () => {
    expect(boughtOf({ latest: 4, store: 'Aldi' }).map(b => b.name)).toEqual(['beef', 'milk', 'eggs', 'rice']);
    const g: Grocery = { stores: [], items: [item('oats')] };
    const out = groceryFacts(g, { '2026-12': month({ oats: { got: true, cents: 200, at: '2026-12-31T20:00' } }) }, '2027-01-01', { latest: 1 });
    expect(out).toMatchObject({ pricedSum: '$2.00', bought: [{ name: 'oats', month: '2026-12' }] });
  });
  it('counts an earlier purchase in the same month as a past price', () => {
    const g: Grocery = { stores: [], items: [item('oats')] };
    const out = groceryFacts(g, { '2027-01': month({ oats: { got: true, unpriced: true, at: '2027-01-01T18:00', buys: [{ at: '2027-01-01T08:00', qty: 1, cents: 250 }] } }) }, '2027-01-01', { latest: 1 });
    expect(out).toMatchObject({ bought: [{ priceState: 'none', past: [{ month: '2027-01', price: '$2.50 each' }] }] });
  });
  it('sends no person, group, payer, share or note', () => {
    expect(JSON.stringify(ask({}))).not.toMatch(/sam|home|secret|share|payer/i);
  });
});
