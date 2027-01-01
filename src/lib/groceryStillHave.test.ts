import { describe, expect, it } from 'vitest';
import { STILL_HAVE_MAX, stillHaveRows } from './groceryStillHave.js';
import type { Grocery, GroceryItem, GroceryLine, GroceryMonth } from '../types.ts';

const item = (id: string, n = id, extra: Partial<GroceryItem> = {}): GroceryItem => ({ id, n, store: 'Aldi', qty: 1, cents: 100, every: true, out: false, ...extra });
const cat = (...items: GroceryItem[]): Grocery => ({ stores: ['Aldi'], items });
const m = (lines: Record<string, GroceryLine>): GroceryMonth => ({ lines, pulled: [] });
const have: GroceryLine = { have: true };
const TODAY = '2026-09-24';
const NOW = '2026-09';
const ids = (g: Grocery, months: Record<string, GroceryMonth>, today = TODAY, key = NOW) => stillHaveRows(g, months, key, today).map(r => r.id);
const bought = (at: string): GroceryLine => ({ got: true, at });

describe('stillHaveRows', () => {
  it('lists a ticked item not bought for 60 days or more, and not one bought 59 days ago', () => {
    const g = cat(item('old'), item('new'));
    const months = { '2026-07': m({ old: bought('2026-07-26T10:00'), new: bought('2026-07-27') }), [NOW]: m({ old: have, new: have }) };
    expect(stillHaveRows(g, months, NOW, TODAY)).toEqual([{ id: 'old', n: 'old', text: 'Last bought 26 Jul' }]);
  });
  it('leaves out an unticked item, one bought this month and a used one-time item', () => {
    const g = cat(item('off'), item('got'), item('once', 'once', { oneTime: '2026-05' }));
    const months = { '2026-05': m({ off: bought('2026-05-01'), got: bought('2026-05-01'), once: bought('2026-05-01') }), [NOW]: m({ got: { got: true, at: '2026-09-01' }, once: have }) };
    expect(ids(g, months)).toEqual([]);
  });
  it('counts a closed purchase, including one closed this month', () => {
    const g = cat(item('a'));
    expect(ids(g, { '2026-01': m({ a: have }), '2026-06': m({ a: { have: true, buys: [{ at: '2026-06-02' }] } }), [NOW]: m({ a: have }) })).toEqual(['a']);
    expect(ids(g, { '2026-01': m({ a: have }), [NOW]: m({ a: { have: true, buys: [{ at: '2026-09-02' }] } }) })).toEqual([]);
  });
  it('dates a purchase with only a month as its last day, never later than today', () => {
    const g = cat(item('a'));
    const months = { '2026-07': m({ a: { got: true } }), [NOW]: m({ a: have }) };
    expect(ids(g, months, '2026-09-28')).toEqual([]); // 31 Jul is 59 days back
    expect(stillHaveRows(g, months, NOW, '2026-09-29')[0]).toMatchObject({ text: 'Last bought Jul 2026' });
    expect(ids(g, { '2026-12': m({ a: { got: true } }), [NOW]: m({ a: have }) })).toEqual([]); // bought ahead
  });
  it('dates a never-bought item from the start of its current run of ticks', () => {
    const g = cat(item('a'));
    const run = { '2026-06': m({ a: have }), '2026-08': m({ a: have }), [NOW]: m({ a: have }) }; // a skipped calendar month does not break it
    expect(stillHaveRows(g, run, NOW, TODAY)).toEqual([{ id: 'a', n: 'a', text: 'Ticked since Jun 2026, no purchase saved' }]);
    expect(ids(g, { ...run, '2026-08': m({ other: have }) })).toEqual([]); // unticked in between, other things ticked: the run is September only
  });
  it('passes over a stored month with no tick on anything, as the new-month carry does', () => {
    const g = cat(item('a'), item('b'));
    const months = { '2026-06': m({ a: have }), '2026-08': m({ b: { cents: 200 } }), [NOW]: m({ a: have }) };
    expect(stillHaveRows(g, months, NOW, TODAY)[0]!.text).toBe('Ticked since Jun 2026, no purchase saved');
  });
  it('names the store on a row whose name another store also has', () => {
    const g = cat(item('a', 'Milk'), item('b', 'milk', { store: '' }), item('c', 'Rice'));
    const months = { '2026-01': m({ a: have, c: have }), [NOW]: m({ a: have, c: have }) };
    expect(stillHaveRows(g, months, NOW, TODAY).map(r => r.n)).toEqual(['Milk (Aldi)', 'Rice']);
    const both = { '2026-01': m({ a: have, b: have }), [NOW]: m({ a: have, b: have }) };
    expect(stillHaveRows(g, both, NOW, TODAY).map(r => r.n)).toEqual(['Milk (Aldi)', 'milk (Anywhere)']);
  });
  it('is not listed at once when ticked again by hand after an old purchase', () => {
    const g = cat(item('a'));
    expect(ids(g, { '2026-02': m({ a: bought('2026-02-01') }), '2026-08': m({ other: have }), [NOW]: m({ a: have }) })).toEqual([]);
  });
  it('is out for 60 days from Still have it, and a later date reads as today', () => {
    const months = { '2026-01': m({ a: have }), [NOW]: m({ a: have }) };
    expect(ids(cat(item('a', 'a', { keptAt: '2026-07-27' })), months)).toEqual([]);
    expect(ids(cat(item('a', 'a', { keptAt: '2026-07-26' })), months)).toEqual(['a']);
    expect(ids(cat(item('a', 'a', { keptAt: '2027-03-01' })), months)).toEqual([]);
  });
  it('shows the oldest first, ties by name, at most five', () => {
    const g = cat(...['f', 'e', 'd', 'c', 'b', 'a', 'z'].map(id => item(id)));
    const old = Object.fromEntries(g.items.map(i => [i.id, bought(i.id === 'z' ? '2026-01-01' : '2026-03-01')]));
    const months = { '2026-01': m(old), [NOW]: m(Object.fromEntries(g.items.map(i => [i.id, have]))) };
    expect(STILL_HAVE_MAX).toBe(5);
    expect(ids(g, months)).toEqual(['z', 'a', 'b', 'c', 'd']);
  });
  it('is empty for a month with nothing saved', () => {
    expect(ids(cat(item('a')), {})).toEqual([]);
  });
});
