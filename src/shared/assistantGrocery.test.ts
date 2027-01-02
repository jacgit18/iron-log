import { describe, expect, it } from 'vitest';
import type { Grocery, GroceryItem, GroceryMonth } from '../types.ts';
import { groceryAnswer, groceryFacts, MAX_BOUGHT } from './assistantGrocery.js';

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
    expect(ask({ latest: 3, total: 32.57 })).toMatchObject({ items: 3, pricedItems: 2, unpricedItems: 1, pricedSum: '$12.00', statedTotal: '$32.57', leftAfterPriced: '$20.57', taxRecorded: [{ month: '2027-01', store: 'Aldi', tax: '$0.40' }] });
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
  it('leaves estimates out of past prices, from an open line and a closed purchase alike', () => {
    const g: Grocery = { stores: [], items: [item('oats')] };
    const out = groceryFacts(g, {
      '2026-11': month({ oats: { got: true, cents: 310, est: true, at: '2026-11-02T10:00' } }),
      '2026-12': month({ oats: { buys: [{ at: '2026-12-01T10:00', qty: 1, cents: 320, est: true }, { at: '2026-12-08T10:00', qty: 1, cents: 250 }] } }),
      '2027-01': month({ oats: { got: true, unpriced: true, at: '2027-01-01T18:00' } }),
    }, '2027-01-01', { latest: 1 });
    expect(out).toMatchObject({ bought: [{ past: [{ month: '2026-12', price: '$2.50 each' }] }] });
    expect(JSON.stringify(out)).not.toMatch(/3\.10|3\.20/);
  });
  it('sends no person, group, payer, share or note', () => {
    expect(JSON.stringify(ask({}))).not.toMatch(/sam|home|secret|share|payer/i);
  });
  const oats = (extra: Partial<GroceryItem> = {}): Grocery => ({ stores: ['Aldi', 'Costco'], items: [item('oats', extra)] });
  const jan = (lines: GroceryMonth['lines'], extra: Partial<GroceryMonth> = {}) => ({ '2027-01': month(lines, extra) });

  it('allows for a receipt credit when all of that store’s purchases are counted', () => {
    const m = jan({ oats: { got: true, cents: 3000 } }, { credit: { Aldi: 300 } });
    expect(groceryFacts(oats(), m, '2027-01-01', { total: 32.57 })).toMatchObject({ leftAfterPriced: '$5.57', creditRecorded: [{ month: '2027-01', store: 'Aldi', credit: '$3.00', counted: true }] });
    expect(groceryFacts(oats(), m, '2027-01-01', { total: 26 })).toMatchObject({ pricedSumIsOverTotalBy: '$1.00' });
  });
  it('takes a store no lower than zero with its credit, unless a purchase there has no price', () => {
    const g: Grocery = { stores: ['Aldi', 'Costco'], items: [item('oats'), item('soap', { store: 'Costco' })] };
    const over = jan({ oats: { got: true, cents: 100 }, soap: { got: true, cents: 1000 } }, { credit: { Aldi: 500 } });
    expect(groceryFacts(g, over, '2027-01-01', { total: 10 })).toMatchObject({ leftAfterPriced: '$0.00', creditRecorded: [{ store: 'Aldi', credit: '$5.00', counted: true }] });
    expect(groceryFacts(g, over, '2027-01-01', { total: 10 })).toMatchObject({ creditRecorded: [{ credit: '$5.00', applied: '$1.00' }] });
    const taxed = jan({ oats: { got: true, cents: 100 }, soap: { got: true, cents: 1000 } }, { tax: { Aldi: 20 }, credit: { Aldi: 500 } });
    expect(groceryFacts(g, taxed, '2027-01-01', { total: 10 })).toMatchObject({ leftAfterPriced: '$0.20', creditRecorded: [{ applied: '$1.20' }] }); // the tax is part of what the credit can cover
    const odd = jan({ oats: { buys: [{ store: 'constructor', cents: 500 }] } }, { tax: { Aldi: 1 }, credit: { constructor: 100 } });
    expect(groceryFacts(g, odd, '2027-01-01', { total: 4 })).toMatchObject({ leftAfterPriced: '$0.00', creditRecorded: [{ credit: '$1.00' }] });
    const unpriced = jan({ milk: { got: true, unpriced: true } }, { credit: { Aldi: 500 } });
    expect(groceryFacts({ ...g, items: [item('milk')] }, unpriced, '2027-01-01', { total: 10 })).toMatchObject({ leftAfterPriced: '$15.00' });
  });
  it('does not count a credit that may belong to another trip, and leaves out other stores’ credit', () => {
    const g: Grocery = { stores: ['Aldi', 'Costco'], items: [item('oats'), item('milk'), item('rice', { store: '' })] };
    const m = jan({ oats: { got: true, cents: 500, at: '2027-01-01T10:00' }, milk: { got: true, cents: 200, at: '2027-01-01T09:00' } }, { credit: { Aldi: 100, Costco: 900 } });
    expect(groceryFacts(g, m, '2027-01-01', { latest: 1, total: 6 })).toMatchObject({ leftAfterPriced: '$1.00', creditRecorded: [{ month: '2027-01', store: 'Aldi', credit: '$1.00', counted: false }] });
    const anywhere = jan({ rice: { got: true, cents: 400 } }, { credit: { '': 100 }, tax: { '': 20 } });
    expect(groceryFacts(g, anywhere, '2027-01-01', {})).toMatchObject({ creditRecorded: [{ store: 'Anywhere', counted: true }], taxRecorded: [{ month: '2027-01', store: 'Anywhere', tax: '$0.20' }] });
  });
  it('gives the price now on the item for a purchase with none, outside the sum', () => {
    const out = groceryFacts(oats({ cents: 300 }), jan({ oats: { got: true, unpriced: true } }), '2027-01-01', {});
    expect(out).toMatchObject({ pricedSum: '$0.00', bought: [{ priceState: 'none', currentPrice: '$3.00 each' }] });
  });
  it('reads weighed items, unit items and closed purchases with or without a price', () => {
    const out = groceryFacts(oats({ unit: 'lb' }), jan({ oats: { buys: [{ prices: [100, 150] }, { qty: 3 }, { store: 'Costco' }] } }), '2027-01-01', {});
    expect(out).toMatchObject({ items: 3, pricedItems: 1, pricedSum: '$2.50' });
    expect('bought' in out && out.bought!.map(b => b.count)).toEqual(['2 lb', '3 lb', '1 lb']);
  });
  it('ignores a question it cannot read', () => {
    const q = { month: 'June', store: 7, latest: 1.5, total: -4 };
    const out = groceryFacts(oats(), jan({ oats: { got: true, cents: 100 } }), '2027-01-01', q);
    expect(out).toMatchObject({ month: '2027-01', items: 1, pricedSum: '$1.00' });
    expect(out).not.toHaveProperty('statedTotal');
    expect(groceryFacts(oats(), {}, '2027-01-01', { total: Number.NaN })).toEqual({ month: '2027-01', nothingBought: true });
  });
  it('counts a purchase of an item since removed from the list, so nothing is left that was spent', () => {
    const m = jan({ oats: { got: true, cents: 1000 }, gone: { got: true, cents: 2000, store: 'Aldi' } }, { credit: { Aldi: 300 } });
    expect(groceryFacts(oats(), m, '2027-01-01', { total: 27 })).toMatchObject({ items: 2, pricedSum: '$30.00', leftAfterPriced: '$0.00' });
    expect(groceryFacts({ stores: ['Aldi'], items: [] }, m, '2027-01-01', {})).toMatchObject({ items: 2, bought: [{ store: 'Anywhere' }, { name: 'A removed item', store: 'Aldi' }] });
  });
  it('files an item whose store is no longer listed under Anywhere, with its credit', () => {
    const m = jan({ oats: { got: true, cents: 1000 } }, { credit: { '': 300 } });
    expect(groceryFacts(oats({ store: 'Lidl' }), m, '2027-01-01', { total: 7 })).toMatchObject({ bought: [{ store: 'Anywhere' }], leftAfterPriced: '$0.00' });
  });
  it('points to the latest month that has the store asked about', () => {
    const g: Grocery = { stores: ['Aldi', 'Costco'], items: [item('oats'), item('rice', { store: 'Costco' })] };
    const months = { '2026-11': month({ oats: { got: true, cents: 100 } }), '2026-12': month({ rice: { got: true, cents: 100 } }), ...jan({ rice: { got: true, cents: 100 } }) };
    expect(groceryFacts(g, months, '2027-01-01', { store: 'Aldi' })).toMatchObject({ nothingAtStore: true, latestMonthWithPurchases: '2026-11' });
  });
  it('lists at most MAX_BOUGHT and says how many more there are', () => {
    const items = Array.from({ length: MAX_BOUGHT + 2 }, (_, i) => item(`i${i}`));
    const out = groceryFacts({ stores: [], items }, jan(Object.fromEntries(items.map(i => [i.id, { got: true as const, cents: 1 }]))), '2027-01-01', {});
    expect(out).toMatchObject({ items: MAX_BOUGHT + 2, more: 2 });
  });
});

// Brief assistant-price-estimates: a saved estimate is its own state, and unpriced purchases are numbered for a price draft.
describe('groceryAnswer for a price draft', () => {
  const draftOf = (g: Grocery, m: Record<string, GroceryMonth>, q: Parameters<typeof groceryFacts>[3]) => {
    const keys = new Map<string, number>();
    return groceryAnswer(g, m, '2027-01-01', q, k => keys.get(k) ?? keys.set(k, keys.size + 1).get(k)!);
  };
  const g: Grocery = { stores: ['Aldi'], items: [item('a'), item('b'), item('c')] };
  const m = (lines: GroceryMonth['lines'], extra: Partial<GroceryMonth> = {}) => ({ '2027-01': month(lines, extra) });

  it('says a saved estimate is one, counts it in the sum and gives it no number', () => {
    const { facts, set } = draftOf(g, m({ a: { got: true, cents: 250, est: true }, b: { got: true, cents: 100, buys: [{ at: '2027-01-01T08:00', cents: 120, est: true }] }, c: { got: true, unpriced: true } }), {});
    expect(facts).toMatchObject({ pricedSum: '$4.70', estimatedItems: 2, estimatedSum: '$3.70', unpricedItems: 1 });
    expect(((facts as { bought: unknown }).bought as { name: string; priceState: string; n?: number }[]).map(b => [b.name, b.priceState, b.n]).sort()).toEqual([['a', 'estimate', undefined], ['b', 'estimate', undefined], ['b', 'saved', undefined], ['c', 'none', 1]]);
    expect(set!.items).toEqual([{ n: 1, month: '2027-01', id: 'c', name: 'c', qty: 1, save: true }]);
  });
  it('fits to what is left after the priced items and the recorded tax', () => {
    const { set } = draftOf(g, m({ a: { got: true, cents: 2296 }, b: { got: true, unpriced: true } }, { tax: { Aldi: 61 } }), { total: 32.57 });
    expect(set).toMatchObject({ statedCents: 3257, fitCents: 900, notes: [] });
    expect(set!.refuse).toBeUndefined();
  });
  it('refuses a total that does not cover the priced items and a cent for each of the rest', () => {
    expect(draftOf(g, m({ a: { got: true, cents: 2000 }, b: { got: true, unpriced: true } }), { total: 20 }).set).toMatchObject({ refuse: 'total-too-low', fitCents: null });
    expect(draftOf(g, m({ a: { got: true, cents: 2000 }, b: { got: true, unpriced: true } }), { total: 10 }).set).toMatchObject({ refuse: 'total-too-low' });
  });
  it('numbers a purchase closed by Ran out or of a removed item, marked as one that cannot be saved', () => {
    const { facts, set } = draftOf({ stores: [], items: [item('a')] }, m({ a: { got: true, unpriced: true, buys: [{ at: '2027-01-01T08:00', unpriced: true }, { at: '2027-01-01T09:00', unpriced: true }] } }), {});
    expect(set!.items.map(i => [i.n, i.save]).sort()).toEqual([[1, false], [2, false], [3, true]]); // newest first: the closed purchases have dates
    expect(((facts as { bought: unknown }).bought as { canSave?: boolean }[]).filter(b => b.canSave === false)).toHaveLength(2);
  });
  it('notes a credit or tax that may belong to another trip, and purchases past the limit', () => {
    const two: GroceryMonth['lines'] = { a: { got: true, cents: 100, at: '2027-01-01T08:00' }, b: { got: true, unpriced: true, at: '2027-01-01T09:00' } };
    expect(draftOf(g, m(two, { tax: { Aldi: 10 }, credit: { Aldi: 50 } }), { latest: 1, total: 20 }).set!.notes).toEqual(['credit', 'tax']);
    const ids = Array.from({ length: MAX_BOUGHT + 1 }, (_, i) => `i${i}`);
    const many = draftOf({ stores: [], items: ids.map(id => item(id)) }, m(Object.fromEntries(ids.map(id => [id, { got: true, unpriced: true }]))), { total: 100 });
    expect(many.set).toMatchObject({ notes: ['more'], fitCents: null });
  });
  it('names a removed item with no name, and gives its pack prices and a past store of Anywhere', () => {
    const grocery: Grocery = { stores: [], items: [item('a', { store: '' })] };
    const months = { '2026-11': month({ a: { got: true, cents: 90, at: '2026-11-01T08:00' } }), ...m({ a: { got: true, prices: [100, 120] }, gone: { got: true, unpriced: true } }) };
    const { facts } = draftOf(grocery, months, {});
    const bought = (facts as { bought: unknown }).bought as { name: string }[];
    expect(bought.find(b => b.name === 'a')).toMatchObject({ priceState: 'saved', lineCost: '$2.20', past: [{ store: 'Anywhere' }] });
    expect(bought).toHaveLength(2);
  });
  it('leaves no draft when every purchase has a price', () => {
    expect(draftOf(g, m({ a: { got: true, cents: 100 } }), {}).set).toBeUndefined();
  });
});
