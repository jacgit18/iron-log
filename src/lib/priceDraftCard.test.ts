import { MAX_CENTS } from '../shared/grocery.js';
import { describe, expect, it } from 'vitest';
import type { Grocery, GroceryItem, GroceryMonth } from '../types.ts';
import type { PriceDraftEvent } from '../shared/priceDraft.js';
import { centsText } from './grocery.js';
import { draftNotes, draftTotal, priceRows, totalText, typedCents } from './priceDraftCard.js';

const item = (id: string, extra: Partial<GroceryItem> = {}): GroceryItem => ({ id, n: id, store: 'Aldi', qty: 1, cents: null, every: true, out: false, ...extra });
const grocery: Grocery = { stores: ['Aldi'], items: [item('milk'), item('beef', { unit: 'lb' }), item('eggs')] };
const months: Record<string, GroceryMonth> = { '2027-01': { lines: { milk: { got: true, unpriced: true }, beef: { got: true, qty: 2, unpriced: true }, eggs: { got: true, cents: 300 } }, pulled: [] } };
const line = (id: string, cents: number) => ({ month: '2027-01', id, name: id, cents });
const event: PriceDraftEvent = { lines: [line('milk', 361), line('beef', 300)], statedCents: 3257, fitCents: 961, others: 0, notes: [] };

describe('price draft card', () => {
  it('reads each line from the live list, and closes one that was priced or removed since', () => {
    const rows = priceRows({ ...event, lines: [...event.lines, line('eggs', 200), line('gone', 100)] }, grocery, months);
    expect(rows.map(r => [r.id, r.open, r.count, r.per])).toEqual([['milk', true, '', ''], ['beef', true, '2 lb', '/lb'], ['eggs', false, '', ''], ['gone', false, '', '']]);
  });
  it('totals the boxes by the live count, and says how that stands against what was paid', () => {
    const rows = priceRows(event, grocery, months);
    expect(draftTotal(rows, {}, centsText)).toBe(961);
    expect(totalText(event, rows, 961)).toBe('With the rest: $32.57, what you paid.');
    const sum = draftTotal(rows, { '2027-01/milk': '4.00' }, centsText)!;
    expect(sum).toBe(1000);
    expect(totalText(event, rows, sum)).toBe('With the rest: $32.96, $0.39 over what you paid.');
    expect(draftTotal(rows, { '2027-01/milk': '' }, centsText)).toBeNull();
    expect(typedCents('0')).toBeNull();
  });
  it('says when the draft is not fitted, and what it left out', () => {
    const loose: PriceDraftEvent = { lines: event.lines, others: 2, notes: ['credit'] };
    expect(totalText(loose, priceRows(loose, grocery, months), 961)).toBe('Not fitted to a total: you did not give one.');
    expect(draftNotes(loose)).toHaveLength(3);
    expect(draftNotes(event)[0]).toContain('fitted to the $9.61 left');
  });
});

it('refuses a price too large to save', () => {
  expect(typedCents(String(MAX_CENTS / 100 + 1))).toBeNull();
  expect(typedCents(String(MAX_CENTS / 100))).toBe(MAX_CENTS);
});
