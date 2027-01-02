import { describe, expect, it } from 'vitest';
import { normGroceryData } from './grocery.js';
import { paidHasEstimate } from './groceryBought.js';
import { closeOpen } from './groceryPurchases.js';
import { monthOwes, purchasesOf, storeStatus } from './grocerySettle.js';
import { itemHistory, lastBoughtText } from './itemHistory.js';
import { normGroceryMonth } from '../shared/grocery.js';
import { mergeGroceryMonth3 } from '../sync/merge.js';
import type { Grocery, GroceryItem, GroceryLine, GroceryMonth } from '../types.ts';

// Brief assistant-price-estimates, PR 1: an estimated price (`est`) is kept with the price it marks, counts in the money and is not a past price.
const item: GroceryItem = { id: 'yog', n: 'Yogurt', store: 'Aldi', qty: 1, cents: null, every: true, out: false };
const month = (line: GroceryLine): GroceryMonth => ({ lines: { yog: line }, pulled: [] });
const est = (cents: number): GroceryLine => ({ got: true, qty: 1, cents, est: true });

describe('the cleaner', () => {
  const clean = (line: object) => normGroceryMonth({ lines: { yog: line }, pulled: [] }).lines.yog;
  it('keeps the mark only beside a single price', () => {
    expect(clean({ got: true, cents: 180, est: true })).toEqual({ got: true, cents: 180, est: true });
    expect(clean({ got: true, est: true })).toEqual({ got: true });
    expect(clean({ got: true, cents: 180, prices: [180], est: true })?.est).toBeUndefined();
    expect(clean({ got: true, cents: 180, est: 'yes' })?.est).toBeUndefined();
  });
  it('keeps it on a closed purchase with a price', () => {
    expect(clean({ buys: [{ qty: 1, cents: 180, est: true }, { qty: 1, unpriced: true, est: true }] })?.buys).toEqual([{ qty: 1, cents: 180, est: true }, { qty: 1, unpriced: true }]);
  });
  it('comes through a backup file', () => {
    const data = normGroceryData({ items: [item], stores: ['Aldi'], months: { '2027-01': month({ ...est(180), buys: [{ qty: 1, cents: 99, est: true }] }) } });
    expect(data?.months['2027-01']?.lines.yog).toEqual({ ...est(180), buys: [{ qty: 1, cents: 99, est: true }] });
  });
});

describe('Ran out', () => {
  const frozen = { qty: 1, store: 'Aldi', share: { with: [] } };
  it('carries the mark only with the price it marked', () => {
    expect(closeOpen(est(180), { ...frozen, cents: 180 })?.buys?.[0]).toMatchObject({ cents: 180, est: true });
    expect(closeOpen({ got: true, cents: 180 }, { ...frozen, cents: 180 })?.buys?.[0]?.est).toBeUndefined();
  });
});

describe('the Bought row\u2019s paid total', () => {
  it('is marked when the ticked purchase or a closed one is an estimate', () => {
    expect(paidHasEstimate(item, month(est(180)))).toBe(true);
    expect(paidHasEstimate(item, month({ got: true, cents: 400, buys: [{ qty: 1, cents: 180, est: true }] }))).toBe(true);
    expect(paidHasEstimate(item, month({ got: true, cents: 400, buys: [{ qty: 1, cents: 180 }] }))).toBe(false);
  });
});

describe('merging two devices', () => {
  const none: GroceryLine = { got: true, qty: 1, unpriced: true };
  const typed: GroceryLine = { got: true, qty: 1, cents: 400 };
  const merged = (base: GroceryLine | null, ours: GroceryLine, theirs: GroceryLine) => mergeGroceryMonth3(base && month(base), month(ours), month(theirs)).week.lines.yog;
  it('never puts one side\u2019s mark on the other side\u2019s typed price', () => {
    expect(merged(none, typed, est(349))).toEqual(typed);
    expect(merged(null, typed, est(349))).toEqual(typed);
    expect(merged(none, est(349), typed)).toEqual(est(349)); // both changed the price: this device's, with its mark
    expect(merged(null, est(349), typed)).toEqual(est(349));
  });
  it('keeps an estimate only one side saved, and lets the other side\u2019s tick count change through', () => {
    expect(merged(none, { ...none, qty: 2 }, est(349))).toEqual({ got: true, qty: 2, cents: 349, est: true });
    expect(merged(null, none, est(349))).toEqual(est(349));
  });
  it('drops the mark when the side that changed the price typed it', () => {
    expect(merged(est(349), est(349), typed)).toEqual(typed);
    expect(merged(est(400), est(400), typed)).toEqual(typed); // the same cents, now real
  });
});

describe('past prices', () => {
  const months = { '2027-01': month(est(100)), '2026-12': month({ got: true, qty: 1, cents: 300 }), '2026-11': month({ buys: [{ qty: 1, cents: 50, est: true }] }) };
  it('lists estimates, marked, and leaves them out of cheapest and average', () => {
    const h = itemHistory(item, months);
    expect(h.purchases.map(p => p.est ?? false)).toEqual([true, false, true]);
    expect([h.cheapestEach, h.averageEach, h.priced]).toEqual([300, 300, 1]);
  });
  it('does not quote an estimate as the last price', () => {
    expect(lastBoughtText(item, itemHistory(item, months), '2027-01')).toBe('Last: estimate only at Aldi, Jan');
  });
});

describe('money and the settle-up', () => {
  const g: Grocery = { stores: ['Aldi', 'BJs'], items: [item, { ...item, id: 'rice', store: 'BJs' }], groups: [{ id: 'g', n: 'Home', stores: ['Aldi', 'BJs'], people: [{ id: 'sam', n: 'Sam' }] }] };
  const m: GroceryMonth = { lines: { yog: est(200), rice: { got: true, qty: 1, cents: 600 } }, pulled: [] };
  const row = (month: GroceryMonth, store: string) => storeStatus(g, month, store).rows.find(r => r.id === 'sam');
  it('counts an estimate in what others owe and marks only the rows it is part of', () => {
    expect(monthOwes(g, m).owed).toBe(400);
    expect(row(m, 'Aldi')).toMatchObject({ cents: 100, est: true });
    expect(row(m, 'BJs')?.est).toBeUndefined();
    expect(purchasesOf(g, m).map(p => p.est ?? false)).toEqual([true, false]);
  });
  it('marks a closed estimated purchase too', () => {
    expect(row({ lines: { yog: { buys: [{ qty: 1, cents: 200, est: true, store: 'Aldi', share: { with: ['sam'] } }] } }, pulled: [] }, 'Aldi')?.est).toBe(true);
  });
  it('marks your own "you owe" row when your share holds an estimate', () => {
    const theirs: GroceryMonth = { ...m, payer: { Aldi: 'sam' } };
    expect(storeStatus(g, theirs, 'Aldi').rows.find(r => r.kind === 'youOwe')?.est).toBe(true);
  });
});
