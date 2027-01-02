import { describe, expect, it } from 'vitest';
import type { Grocery, GroceryItem, GroceryMonth } from '../types.ts';
import { allIds, allPicked, boughtRows, boughtTotal, paidCost, paidLine, paidPill, paidSort, storeIds } from './groceryBought.js';

const item = (id: string, store: string): GroceryItem => ({ id, n: id, store, qty: 1, cents: 100, every: true, out: false });
const g: Grocery = { stores: ['Aldi', 'Costco'], items: [item('a', 'Aldi'), item('b', 'Aldi'), item('c', 'Costco'), item('d', 'Costco')] };
const month = (lines: GroceryMonth['lines']): GroceryMonth => ({ lines, pulled: [] });

describe('boughtRows', () => {
  it('keeps only the ticked rows, in order', () => {
    expect(boughtRows(g.items, month({ d: { got: true }, b: { got: true } })).map(i => i.id)).toEqual(['b', 'd']);
  });
});

describe('select all helpers', () => {
  const groups = [{ store: 'Aldi', items: [item('a', 'Aldi'), item('b', 'Aldi')] }, { store: 'Costco', items: [item('c', 'Costco')] }];
  it('takes every row, or one store, or nothing for an unknown store', () => {
    expect(allIds(groups)).toEqual(['a', 'b', 'c']);
    expect(storeIds(groups, 'Aldi')).toEqual(['a', 'b']);
    expect(storeIds(groups, 'Nowhere')).toEqual([]);
  });
  it('says all are picked only when the list is not empty and every id is in', () => {
    expect(allPicked(['a', 'b'], new Set(['a', 'b', 'c']))).toBe(true);
    expect(allPicked(['a', 'b'], new Set(['a']))).toBe(false);
    expect(allPicked([], new Set(['a']))).toBe(false);
  });
});

describe('what the Bought view says was paid', () => {
  const closed = { qty: 1, cents: 400, store: 'Aldi' };
  const twice = month({ a: { got: true, qty: 1, cents: 450, buys: [closed] } });
  const ranOut = month({ a: { buys: [closed] } });

  it('counts every purchase of the month, not only the open one', () => {
    expect(paidCost(g.items[0]!, twice)).toBe(850);
    expect(boughtTotal(g.items, twice)).toBe(850);
  });
  it('counts only what was paid for an item run out of, not its usual price', () => {
    expect(paidCost(g.items[0]!, ranOut)).toBe(400);
  });
  it('is the count times the price for a single purchase, and nothing for a row not bought', () => {
    expect(paidCost(g.items[0]!, month({ a: { got: true, qty: 2 } }))).toBe(200);
    expect(paidCost(g.items[1]!, twice)).toBe(0);
  });
  it('words a row with earlier purchases as what was paid in all', () => {
    expect(paidPill(g.items[0]!, twice)).toBe('$8.50 paid');
    expect(paidPill(g.items[0]!, ranOut)).toBe('$4.00 paid');
  });
  it('leaves a row with one purchase, or no prices at all, as it was', () => {
    expect(paidPill(g.items[0]!, month({ a: { got: true } }))).toBeNull();
    expect(paidPill(g.items[0]!, month({ a: { buys: [{ qty: 1, unpriced: true }] } }))).toBeNull();
  });
});

describe('the Bought line and price sort', () => {
  const shown = [{ store: 'Aldi', items: [g.items[0]!] }];
  const gone = [g.items[1]!, g.items[2]!]; // b at Aldi, c at Costco, both removed since
  const m = month({ a: { got: true }, b: { got: true }, c: { got: true } });
  it('with a store chip or search, adds the rows on screen and removed items of the same stores', () => {
    expect(paidLine(shown, gone, false, m)).toEqual({ count: 2, got: 2, paid: 200 });
  });
  it('adds every removed item with the whole view on screen, whether or not its store has a row on screen', () => {
    // Costco has no row on screen here: it may still have listed items that were not bought
    expect(paidLine(shown, gone, true, m)).toEqual({ count: 3, got: 3, paid: 300 });
    expect(paidLine(shown, gone, false, m)).toEqual({ count: 2, got: 2, paid: 200 });
    expect(paidLine([], [g.items[2]!], true, m)).toEqual({ count: 1, got: 1, paid: 100 });
  });
  it('counts what was paid, not the list price, for rows not bought', () => {
    const past = month({ a: { buys: [{ qty: 1, cents: 400 }] } });
    expect(paidLine([{ store: 'Aldi', items: [g.items[0]!, g.items[1]!] }], [], true, past)).toEqual({ count: 2, got: 1, paid: 400 }); // run out since is still bought
  });
  it('sorts a free purchase by its price and an unpriced one as having none', () => {
    expect(paidSort(g.items[0]!, month({ a: { got: true, cents: 0 } }))).toBe(0);
    expect(paidSort(g.items[0]!, month({ a: { buys: [{ qty: 1, unpriced: true }] } }))).toBeNull();
    expect(paidSort(g.items[0]!, month({ a: { buys: [{ qty: 1, cents: 400 }] } }))).toBe(400);
  });
});
