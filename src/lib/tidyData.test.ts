import { describe, expect, it } from 'vitest';
import { normalizeData } from './export.js';
import { mergeGrocery, normGrocery } from './grocery.js';
import { createStaged, proposeItem, stageDraft } from './groceryReceipt.js';
import { normGroceryItem, validGroceryItem } from '../shared/grocery.js';
import type { GroceryItem } from '../types.ts';

// Brief receipt-tidy-names: the `tidy` key on a grocery item ('receipt': made by a receipt, name not yet confirmed) is accepted, kept by backup and import, refused by the API check when it is anything else, and set only for a name the person left as the receipt's tidied wording.
const base = { id: 'zevia', n: 'Zevia soda 12pk', store: 'Aldi', qty: 1, cents: 300, every: true, out: false };

describe('item tidy marker', () => {
  it('is kept as "receipt" and dropped for anything else', () => {
    expect(normGroceryItem({ ...base, tidy: 'receipt' })?.tidy).toBe('receipt');
    expect(normGroceryItem({ ...base, tidy: true })).not.toHaveProperty('tidy');
    expect(normGroceryItem({ ...base })).not.toHaveProperty('tidy');
  });
  it('the API check accepts exactly what the app writes', () => {
    expect(validGroceryItem({ ...base, tidy: 'receipt' })).toBe(true);
    expect(validGroceryItem({ ...base })).toBe(true);
    expect(validGroceryItem({ ...base, tidy: true })).toBe(false);
    expect(validGroceryItem({ ...base, tidy: 'ai' })).toBe(false);
  });
  it('survives a backup round trip and an import merge', () => {
    const g = { stores: ['Aldi'], items: [{ ...base, tidy: 'receipt' }], months: {} };
    const out = normalizeData(JSON.parse(JSON.stringify({ app: 'iron-log', format: 1, config: {}, grocery: g })));
    expect(out.grocery?.items[0]?.tidy).toBe('receipt');
    expect(normGrocery(g).items[0]?.tidy).toBe('receipt');
    const merged = mergeGrocery(normGrocery(null), {}, { stores: ['Aldi'], items: [{ ...base, tidy: 'receipt' } as GroceryItem], months: {} } as never);
    expect(merged.grocery.items.find((i: GroceryItem) => i.n === 'Zevia soda 12pk')?.tidy).toBe('receipt');
  });
});

describe('who sets it', () => {
  const line = { text: 'ZEVIA SODA 12PK', qty: 1, grossCents: 899, discountCents: 0, matchId: null };
  it('a draft left as the tidied wording stages a marked item; a name the person typed does not', () => {
    const d = proposeItem(line, undefined, [], '');
    expect(stageDraft(d, [], [], 'new:1')).toMatchObject({ ok: true, item: { n: 'Zevia soda 12pk', madeTidy: true } });
    const typed = stageDraft({ ...d, n: 'Zevia Soda' }, [], [], 'new:2');
    expect(typed.ok && typed.item.madeTidy).toBeUndefined();
  });
  it('createStaged passes the marker to the add action only for a marked staged item', () => {
    const seen: unknown[] = [];
    const api = { addGroceryItem: (d: unknown) => { seen.push(d); return null; }, items: () => [] as GroceryItem[] };
    createStaged({ steps: [{ kind: 'single', id: 's1', qty: 1, cents: 1 }, { kind: 'single', id: 's2', qty: 1, cents: 1 }] } as never, [{ id: 's1', n: 'A', store: '', qty: 1, cents: 1, madeTidy: true }, { id: 's2', n: 'B', store: '', qty: 1, cents: 1 }], api);
    expect(seen[0]).toMatchObject({ tidy: true });
    expect(seen[1]).not.toHaveProperty('tidy');
  });
});
