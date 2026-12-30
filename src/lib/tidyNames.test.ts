import { describe, expect, it } from 'vitest';
import type { GroceryItem } from '../types.ts';
import { addFine, planTidy, pruneFine, saveNamesText, tidyRowText, untidyItems } from './tidyNames.js';

// Brief receipt-tidy-names: the list is derived from names and aliases; the plan is pure.
const item = (id: string, n: string, aliases?: string[], store = ''): GroceryItem => ({ id, n, store, qty: 1, cents: null, every: true, out: false, ...(aliases ? { aliases } : {}) });
const items = [
  item('a', 'Zevia soda 12pk', ['ZEVIA SODA 12PK']),
  item('b', 'Olive oil', ['KS EXTRA VIRGIN OL 2L']), // renamed: no longer untidy
  item('c', 'Rice'), // no alias
  item('d', 'Ks extra virgin ol 2l', ['KS  EXTRA VIRGIN OL 2L']),
  item('e', 'zevia soda 12pk', ['Zevia Soda 12pk', 'OTHER']), // case ignored
];

describe('untidyItems', () => {
  it('lists items named as the tidied wording of an alias, in list order, case ignored', () => {
    expect(untidyItems(items).map(u => u.item.id)).toEqual(['a', 'd', 'e']);
    expect(untidyItems(items)[0]!.text).toBe('ZEVIA SODA 12PK');
  });
  it('never lists an item renamed away, one with no alias or one whose alias differs', () => {
    const ids = untidyItems(items).map(u => u.item.id);
    expect(ids).not.toContain('b'); expect(ids).not.toContain('c');
  });
  it('skips dismissed ids', () => {
    expect(untidyItems(items, new Set(['a'])).map(u => u.item.id)).toEqual(['d', 'e']);
    expect(untidyItems(items, ['d']).map(u => u.item.id)).toEqual(['a', 'e']);
  });
});

describe('planTidy', () => {
  it('returns renames, skips unchanged rows and keeps the typed spacing clean', () => {
    const p = planTidy(items, [{ id: 'a', typed: '  Zevia   Soda ' }, { id: 'd', typed: 'Ks extra virgin ol 2l' }]);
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
    const list = [...items, item('f', 'Soda'), item('g', 'Cola', undefined, 'Costco')];
    expect(planTidy(list, [{ id: 'a', typed: 'soda' }]).refused).toHaveLength(1);
    expect(planTidy(list, [{ id: 'a', typed: 'Cola' }]).renames).toHaveLength(1);
  });
  it('refuses the second of two rows typed the same in one store', () => {
    const p = planTidy(items, [{ id: 'a', typed: 'Soda' }, { id: 'e', typed: 'SODA' }]);
    expect(p.renames.map(r => r.id)).toEqual(['a']);
    expect(p.refused.map(r => r.id)).toEqual(['e']);
  });
  it('drops a row whose item is gone, renamed elsewhere or dismissed', () => {
    const p = planTidy(items, [{ id: 'zz', typed: 'x' }, { id: 'b', typed: 'x' }, { id: 'a', typed: 'x' }], ['a']);
    expect(p.gone).toEqual(['zz', 'b', 'a']);
  });
});

describe('Looks fine ids', () => {
  it('forgets an item that is gone or renamed, keeps one still untidy', () => {
    expect(pruneFine(['a', 'b', 'x'], items)).toEqual(['a']);
  });
  it('adds an id once', () => { expect(addFine(['a'], 'a')).toEqual(['a']); expect(addFine(['a'], 'd')).toEqual(['a', 'd']); });
  it('words', () => { expect(tidyRowText(14)).toBe('Tidy names (14)'); expect(saveNamesText(1)).toBe('Save 1 name'); expect(saveNamesText(3)).toBe('Save 3 names'); });
});
