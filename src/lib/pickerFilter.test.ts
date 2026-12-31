import { describe, it, expect } from 'vitest';
import type { CatalogItem } from '../types.ts';
import { keepCatalog, keepMine, filterOn, NO_FILTER } from './pickerFilter.js';
import { BROWSE_MAX, pickerOptions, type MineOption } from './picker.js';

const mine: MineOption[] = [
  { id: 'row', name: 'Cable Row', eq: 'cable', primary: ['lats'] },
  { id: 'curl', name: 'Barbell Curl', eq: 'barbell', primary: ['biceps'] },
  { id: 'pull', name: 'Cable Pulldown', eq: 'cable', primary: ['lats', 'biceps'] },
  { id: 'x', name: 'Mystery' }, // no muscle, no equipment
];
const cat = (id: string, name: string, eq: string | null, p?: string[]) => ({ id, name, data: { eq, ...(p ? { muscles: { p } } : {}) } }) as unknown as CatalogItem;
const catalog = [cat('c:1', 'Face Pull', 'cable', ['reardelt']), cat('c:2', 'Seated Row', 'cable', ['lats']), cat('c:3', 'Chin Up', 'bodyweight', ['lats']), cat('c:4', 'Blank', null)];
const ids = (l: { id: string }[]) => l.map(x => x.id);

describe('picker filters', () => {
  it('no filter keeps everything', () => {
    expect(filterOn(NO_FILTER)).toBe(false);
    expect(keepMine(mine, NO_FILTER)).toHaveLength(4);
    expect(keepCatalog(catalog, undefined)).toHaveLength(4);
  });
  it('Muscle matches the primary tag only; Equipment matches exactly', () => {
    expect(ids(keepMine(mine, { muscle: 'lats', eq: '' }))).toEqual(['row', 'pull']);
    expect(ids(keepMine(mine, { muscle: '', eq: 'cable' }))).toEqual(['row', 'pull']);
    expect(ids(keepCatalog(catalog, { muscle: 'lats', eq: '' }))).toEqual(['c:2', 'c:3']);
    expect(ids(keepCatalog(catalog, { muscle: '', eq: 'cable' }))).toEqual(['c:1', 'c:2']);
  });
  it('the two filters combine, and an exercise with nothing set matches neither', () => {
    expect(ids(keepMine(mine, { muscle: 'lats', eq: 'cable' }))).toEqual(['row', 'pull']);
    expect(ids(keepCatalog(catalog, { muscle: 'lats', eq: 'cable' }))).toEqual(['c:2']);
    expect(keepMine(mine, { muscle: 'lats', eq: 'barbell' })).toEqual([]);
    expect(ids(keepMine(mine, { muscle: 'quads', eq: '' }))).toEqual([]);
    expect(ids(keepCatalog(catalog, { muscle: '', eq: 'none' }))).toEqual([]);
  });
  it('with text empty, a filter lists matching catalog items; clearing it restores the usual list', () => {
    const f = { muscle: 'lats', eq: '' };
    const on = pickerOptions('', mine, catalog, { filter: f });
    expect(ids(on.mine.shown)).toEqual(['pull', 'row']);
    expect(ids(on.catalog.shown)).toEqual(['c:3', 'c:2']);
    const off = pickerOptions('', mine, catalog, { filter: NO_FILTER });
    expect(off.mine.shown).toHaveLength(4);
    expect(off.catalog.shown).toEqual([]);
  });
  it('typed text and filters combine', () => {
    const o = pickerOptions('row', mine, catalog, { filter: { muscle: 'lats', eq: 'cable' } });
    expect(ids(o.mine.shown)).toEqual(['row']);
    expect(ids(o.catalog.shown)).toEqual(['c:2']);
  });
  it('caps a browse list at 30 and counts the rest', () => {
    const many = Array.from({ length: 45 }, (_, i) => cat(`c:${i}`, `Ex ${String(i).padStart(2, '0')}`, 'cable', ['lats']));
    const o = pickerOptions('', [], many, { filter: { muscle: 'lats', eq: '' } });
    expect(o.catalog.shown).toHaveLength(BROWSE_MAX);
    expect(o.catalog.hidden).toBe(15);
  });
  it('not syncing: no catalog, your own exercises still narrow', () => {
    const o = pickerOptions('', mine, [], { filter: { muscle: '', eq: 'barbell' } });
    expect(ids(o.mine.shown)).toEqual(['curl']);
    expect(o.catalog.shown).toEqual([]);
  });
});
