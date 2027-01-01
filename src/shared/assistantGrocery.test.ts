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
  }, { tax: { Aldi: 40 }, payer: { Aldi: 'sam' } }),
};
const ask = (q: Parameters<typeof groceryFacts>[3]) => groceryFacts(grocery, months, '2027-01-01', q);
const boughtOf = (q: Parameters<typeof groceryFacts>[3]) => { const out = ask(q); if (!('bought' in out) || !out.bought) throw new Error('nothing bought'); return out.bought; };

describe('groceryFacts', () => {
  it('says where each price came from: this purchase, the usual price, or none', () => {
    expect(boughtOf({ store: 'aldi' }).map(b => [b.name, b.priceFrom, b.lineCost])).toEqual([['beef', 'this_purchase', '$9.00'], ['milk', 'none', undefined], ['eggs', 'usual_price', '$3.00']]);
  });
  it('gives earlier priced purchases for an item', () => {
    expect(boughtOf({}).find(b => b.name === 'milk')!.past).toEqual([{ month: '2026-11', store: 'Aldi', price: '$2.89 each' }]);
  });
  it('sums the priced items and takes them from a stated total, for the latest ticked only', () => {
    expect(ask({ latest: 3, total: 32.57 })).toMatchObject({ items: 3, pricedItems: 2, unpricedItems: 1, usualPriceItems: 1, pricedSum: '$12.00', statedTotal: '$32.57', leftAfterPriced: '$20.57', taxRecordedThisMonth: [{ store: 'Aldi', tax: '$0.40' }] });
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
    expect(ask({ month: '2026-10' })).toEqual({ month: '2026-10', nothingBought: true });
    expect(ask({ store: 'Whole Foods' })).toEqual({ month: '2027-01', nothingBought: true });
  });
  it('sends no person, group, payer, share or note', () => {
    expect(JSON.stringify(ask({}))).not.toMatch(/sam|home|secret|share|payer/i);
  });
});
