import { describe, expect, it } from 'vitest';
import type { GroceryItem } from '../types.ts';
import { planTidy, refusedStatus, saveNamesText, tidyRowText, untidyItems } from './tidyNames.js';

// Brief receipt-tidy-names: the list is the items marked `tidy` (made by a receipt, name not yet confirmed); the plan is pure.
const item = (id: string, n: string, over: Partial<GroceryItem> = {}): GroceryItem => ({ id, n, store: '', qty: 1, cents: null, every: true, out: false, ...over });
const items = [
  item('a', 'Zevia soda 12pk', { tidy: 'receipt', aliases: ['ZEVIA SODA 12PK'] }),
  item('b', 'Olive oil', { aliases: ['KS EXTRA VIRGIN OL 2L'] }), // named by the person: never listed
  item('c', 'Bananas', { aliases: ['BANANAS'] }), // matched by hand to the person's own item: never listed
  item('d', 'Milk', { tidy: 'receipt' }), // a receipt-made item whose text was already clean, still unconfirmed
  item('e', 'Eggs', { tidy: 'receipt', aliases: ['OTHER', 'EGGS LRG'] }),
];

describe('untidyItems', () => {
  it('lists only the marked items, in list order, with the receipt text to show', () => {
    const u = untidyItems(items);
    expect(u.map(x => x.item.id)).toEqual(['a', 'd', 'e']);
    expect(u.map(x => x.text)).toEqual(['ZEVIA SODA 12PK', '', 'OTHER']);
  });
  it('never lists an item the person named, even when its alias equals its name', () => {
    expect(untidyItems(items).map(x => x.item.id)).not.toContain('c');
    expect(untidyItems(items).map(x => x.item.id)).not.toContain('b');
  });
});

describe('planTidy', () => {
  it('returns renames, skips unchanged rows and keeps the typed spacing clean', () => {
    const p = planTidy(items, [{ id: 'a', typed: '  Zevia   Soda ' }, { id: 'd', typed: 'Milk' }]);
    expect(p.renames).toEqual([{ id: 'a', from: 'Zevia soda 12pk', to: 'Zevia Soda' }]);
    expect(p.unchanged).toEqual(['d']);
    expect(p.refused).toEqual([]);
  });
  it('refuses an empty name and one over 80 characters, only for that row', () => {
    const p = planTidy(items, [{ id: 'a', typed: '   ' }, { id: 'd', typed: 'x'.repeat(81) }, { id: 'e', typed: 'Soda' }]);
    expect(p.refused.map(r => r.id)).toEqual(['a', 'd']);
    expect(p.refused[0]!.reason).toBe('Give the item a name.');
    expect(p.renames.map(r => r.id)).toEqual(['e']);
  });
  it('refuses a name another item holds in the same store, not in another store', () => {
    const list = [...items, item('f', 'Soda'), item('g', 'Cola', { store: 'Costco' })];
    expect(planTidy(list, [{ id: 'a', typed: 'soda' }]).refused).toHaveLength(1);
    expect(planTidy(list, [{ id: 'a', typed: 'Cola' }]).renames).toHaveLength(1);
  });
  it('refuses the second of two rows typed the same in one store', () => {
    const p = planTidy(items, [{ id: 'a', typed: 'Soda' }, { id: 'e', typed: 'SODA' }]);
    expect(p.renames.map(r => r.id)).toEqual(['a']);
    expect(p.refused.map(r => r.id)).toEqual(['e']);
  });
  it('drops a row whose item is gone or no longer marked', () => {
    expect(planTidy(items, [{ id: 'zz', typed: 'x' }, { id: 'b', typed: 'x' }]).gone).toEqual(['zz', 'b']);
  });
});

describe('words', () => {
  it('row and button', () => { expect(tidyRowText(14)).toBe('Tidy names (14)'); expect(saveNamesText(1)).toBe('Save 1 name'); expect(saveNamesText(3)).toBe('Save 3 names'); });
  it('says none were saved, and why, when every row was refused', () => {
    expect(refusedStatus(0, ['That item is already in this store’s list.', 'That item is already in this store’s list.'])).toBe('No names were saved: That item is already in this store’s list.');
    expect(refusedStatus(2, ['x'])).toBe('Renamed 2 items. 1 name could not be saved.');
  });
});
