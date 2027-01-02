import { describe, expect, it } from 'vitest';
import { lineTotal } from '../lib/grocery.js';
import { draftPrices, fitPrices, priceResult, readPriceEvent, type PriceSet } from './priceDraft.js';

const total = (items: readonly { qty: number }[], cents: readonly number[]) => items.reduce((a, i, k) => a + lineTotal(i.qty, cents[k]!), 0);
const offer = (n: number, extra: Partial<PriceSet['items'][number]> = {}) => ({ n, month: '2027-01', id: `i${n}`, name: `item ${n}`, qty: 1, save: true, ...extra });
const set = (extra: Partial<PriceSet> = {}): PriceSet => ({ items: [offer(1), offer(2), offer(3), offer(4)], statedCents: 3257, fitCents: 961, notes: [], ...extra });
const guesses = { prices: [{ n: 1, price: 2 }, { n: 2, price: 4 }, { n: 3, price: 2.5 }, { n: 4, price: 2.25 }] };

describe('fitPrices', () => {
  it('adds up to the amount left, to the cent, keeping the guesses in proportion', () => {
    const items = [200, 400, 250, 225].map(guess => ({ qty: 1, guess }));
    const out = fitPrices(items, 961);
    expect(total(items, out)).toBe(961);
    expect(out[1]! > out[2]! && out[2]! > out[0]!).toBe(true);
  });
  it('is exact whenever one count is 1, whatever the other counts', () => {
    let seed = 7;
    const rnd = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n; };
    for (let run = 0; run < 2000; run++) {
      const items = [{ qty: 1, guess: 1 + rnd(900) }, ...Array.from({ length: rnd(6) }, () => ({ qty: [1, 2, 3, 1.5, 0.75][rnd(5)]!, guess: 1 + rnd(900) }))];
      const target = 2000 + rnd(20_000);
      const out = fitPrices(items, target);
      expect(out.every(c => Number.isInteger(c) && c >= 1)).toBe(true);
      // Others round first; the count-1 items take the difference, unless rounding the others already passed the target.
      const others = items.reduce((a, i, k) => a + (i.qty === 1 ? 0 : lineTotal(i.qty, out[k]!)), 0);
      if (others + items.filter(i => i.qty === 1).length <= target) expect(total(items, out)).toBe(target);
    }
  });
  it('gives the nearest the counts allow when none is 1', () => {
    const items = [{ qty: 2, guess: 100 }];
    expect(total(items, fitPrices(items, 301))).toBe(302);
  });
});

describe('draftPrices', () => {
  it('makes a card whose lines add up to the amount left', () => {
    const out = draftPrices(set(), guesses);
    if (!out.ok) throw new Error(out.why);
    expect(out.sum).toBe(961);
    expect(out.event).toMatchObject({ statedCents: 3257, fitCents: 961, others: 0 });
    expect(out.event.lines.reduce((a, l) => a + l.cents, 0)).toBe(961);
  });
  it('asks for every purchase when one is left out, and refuses a number it did not give', () => {
    expect(draftPrices(set(), { prices: guesses.prices.slice(0, 3) })).toEqual({ ok: false, why: 'missing', missing: [4] });
    expect(draftPrices(set(), { prices: [...guesses.prices, { n: 9, price: 1 }] })).toEqual({ ok: false, why: 'unknown' });
    expect(draftPrices(set(), { prices: [{ n: 1, price: 0 }] })).toMatchObject({ why: 'missing' });
  });
  it('makes no card with no grocery read, too low a total or nothing it can save', () => {
    expect(draftPrices(undefined, guesses)).toEqual({ ok: false, why: 'none' });
    expect(draftPrices(set({ refuse: 'total-too-low' }), guesses)).toEqual({ ok: false, why: 'total-too-low' });
    expect(draftPrices(set({ items: [offer(1, { save: false })] }), { prices: [{ n: 1, price: 2 }] })).toEqual({ ok: false, why: 'nothing-to-save' });
  });
  it('leaves guesses as they are when no total was stated', () => {
    const out = draftPrices(set({ statedCents: null, fitCents: null }), guesses);
    if (!out.ok) throw new Error(out.why);
    expect(out.event.lines.map(l => l.cents)).toEqual([200, 400, 250, 225]);
    expect(out.event).not.toHaveProperty('fitCents');
  });
  it('keeps a share of the amount left for a purchase the card cannot save', () => {
    const out = draftPrices(set({ items: [offer(1), offer(2, { save: false })], fitCents: 600 }), { prices: [{ n: 1, price: 1 }, { n: 2, price: 2 }] });
    if (!out.ok) throw new Error(out.why);
    expect(out.event.lines).toEqual([{ month: '2027-01', id: 'i1', name: 'item 1', cents: 200 }]);
    expect(out.event).toMatchObject({ fitCents: 200, others: 1 });
    expect(out.sum).toBe(200);
  });
});

describe('priceResult', () => {
  const told = (extra: Partial<PriceSet>, raw: unknown = guesses) => priceResult(draftPrices(set(extra), raw));
  it('asks the model to call again for a missing or unknown number', () => {
    expect(told({}, { prices: guesses.prices.slice(0, 3) })).toMatchObject({ ok: false, body: { missing: [4] } });
    expect(told({}, { prices: [{ n: 9, price: 1 }] })).toMatchObject({ ok: false, body: { error: expect.stringContaining('latest get_grocery_prices') } });
  });
  it('says why no card was shown', () => {
    expect(told({ refuse: 'total-too-low' })).toMatchObject({ ok: true, body: { shown: false, note: expect.stringContaining('not enough') } });
  });
  it('gives counts and the amount fitted to, never a price', () => {
    expect(told({})).toEqual({ ok: true, body: { shown: true, items: 4, fitted: true, fittedTo: '$9.61' } });
    expect(told({ statedCents: null, fitCents: null })).toEqual({ ok: true, body: { shown: true, items: 4, fitted: false } });
  });
  it('counts purchases left off the card and passes the notes on', () => {
    expect(told({ items: [offer(1), offer(2, { save: false })], fitCents: 600, notes: ['tax'] }, { prices: guesses.prices.slice(0, 2) }).body).toMatchObject({ items: 1, notOnCard: 1, notes: ['tax'] });
  });
  it('says by how much the card is over or under what it was fitted to', () => {
    expect(told({ items: [offer(1, { qty: 2 })], fitCents: 301 }, { prices: [{ n: 1, price: 1 }] }).body).toMatchObject({ overBy: '$0.01' });
    expect(told({ items: [offer(1, { qty: 3 })], fitCents: 100 }, { prices: [{ n: 1, price: 1 }] }).body).toMatchObject({ underBy: '$0.01' });
  });
});

describe('draftPrices with input it cannot read', () => {
  it('treats it as no guess', () => {
    expect(draftPrices(set(), null)).toMatchObject({ why: 'missing' });
    expect(draftPrices(set(), { prices: [null] })).toEqual({ ok: false, why: 'unknown' });
  });
  it('fits items whose guesses are worth nothing at a cent each', () => {
    expect(fitPrices([{ qty: 2, guess: 0 }], 100)).toEqual([1]);
  });
});

describe('readPriceEvent', () => {
  it('keeps the totals and the count of purchases left off', () => {
    const lines = [{ month: '2027-01', id: 'eggs', name: 'Eggs', cents: 300 }];
    expect(readPriceEvent({ lines, statedCents: 3257, fitCents: 961, others: 2 })).toEqual({ lines, statedCents: 3257, fitCents: 961, others: 2, notes: [] });
    expect(readPriceEvent({ lines, statedCents: -1, fitCents: 1.5 })).toEqual({ lines, others: 0, notes: [] });
    expect(readPriceEvent({ lines: 'x' })).toBeNull();
  });
  it('keeps only well-formed lines', () => {
    const line = { month: '2027-01', id: 'eggs', name: 'Eggs', cents: 300 };
    expect(readPriceEvent({ lines: [line, { ...line, cents: 0 }, { ...line, month: 'x' }, null], others: 0, notes: ['tax', 'nonsense'] })).toEqual({ lines: [line], others: 0, notes: ['tax'] });
    expect(readPriceEvent({ lines: [] })).toBeNull();
    expect(readPriceEvent('x')).toBeNull();
  });
});
