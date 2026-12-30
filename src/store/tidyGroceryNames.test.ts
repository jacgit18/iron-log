import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearStorage } from '../test/browserStubs.js';
import type { Recipe } from '../types.ts';

// Brief receipt-tidy-names: one action renames the items and their untouched made Foods; a clash refuses only its row; one Undo takes it all back.
let useAppStore: typeof import('./useAppStore.js').useAppStore; const st = () => useAppStore.getState();
beforeAll(async () => { ({ useAppStore } = await import('./useAppStore.js')); await st().init(); });
beforeEach(async () => {
  clearStorage();
  const { normGrocery } = await import('../lib/grocery.js');
  useAppStore.setState({ grocery: normGrocery(null), groceryMonths: {}, recipes: [], recipesLoaded: true, diet: [], removed: null });
});
const add = (n: string, alias?: string, tidy = true) => {
  expect(st().addGroceryItem({ n, store: '', qty: '1', price: '', every: true, tidy })).toBeNull();
  const it = st().grocery.items.find(i => i.n === n)!;
  if (alias) st().updateGroceryItem(it.id, { aliases: [alias] });
  return st().grocery.items.find(i => i.id === it.id)!;
};
const food = (item: { id: string }) => st().recipes.find(r => r.home === item.id)!;
const name = (id: string) => st().grocery.items.find(i => i.id === id)!.n;

describe('tidyGroceryNames', () => {
  it('renames items and their untouched made Foods, and Undo takes both back in one step', () => {
    const a = add('Zevia soda 12pk', 'ZEVIA SODA 12PK'), b = add('Ks extra virgin ol 2l', 'KS EXTRA VIRGIN OL 2L');
    expect(food(a).fromGroc).toBe(true);
    const out = st().tidyGroceryNames([{ id: a.id, n: 'Zevia Soda' }, { id: b.id, n: 'Olive oil' }]);
    expect(out).toMatchObject({ done: [a.id, b.id], refused: [], foods: 2 });
    expect(name(a.id)).toBe('Zevia Soda'); expect(food(a).n).toBe('Zevia Soda');
    expect(name(b.id)).toBe('Olive oil'); expect(food(b).n).toBe('Olive oil');
    expect(st().removed).toMatchObject({ scope: 'grocerytidy', verb: 'Renamed', text: '2 items' });
    st().undoRemoved();
    expect(name(a.id)).toBe('Zevia soda 12pk'); expect(food(a).n).toBe('Zevia soda 12pk');
    expect(name(b.id)).toBe('Ks extra virgin ol 2l'); expect(food(b).n).toBe('Ks extra virgin ol 2l');
    expect(st().grocery.items.find(i => i.id === a.id)!.aliases).toEqual(['ZEVIA SODA 12PK']); // the rename's own receipt-name note is gone again
  });
  it('leaves an edited Food alone but still renames its item', () => {
    const a = add('Zevia soda 12pk', 'ZEVIA SODA 12PK');
    useAppStore.setState({ recipes: st().recipes.map((r: Recipe) => { const { fromGroc: _f, ...rest } = r; return { ...rest, kcal: 100 }; }) });
    const out = st().tidyGroceryNames([{ id: a.id, n: 'Zevia Soda' }]);
    expect(out.done).toEqual([a.id]); expect(out.foods).toBe(0);
    expect(name(a.id)).toBe('Zevia Soda'); expect(food(a).n).toBe('Zevia soda 12pk');
  });
  it('leaves a Food already renamed alone, and skips the Food rename when another Food has the name', () => {
    const a = add('Zevia soda 12pk', 'ZEVIA SODA 12PK'), b = add('Ks olive oil lt', 'KS OLIVE OIL LT');
    useAppStore.setState({ recipes: [...st().recipes.map(r => (r.home === a.id ? { ...r, n: 'My soda' } : r)), { id: 'own', n: 'Olive oil', cat: 'ready', ing: [], steps: [] } as Recipe] });
    const out = st().tidyGroceryNames([{ id: a.id, n: 'Soda' }, { id: b.id, n: 'Olive oil' }]);
    expect(out.done).toHaveLength(2); expect(out.foods).toBe(0);
    expect(food(a).n).toBe('My soda'); expect(food(b).n).toBe('Ks olive oil lt');
    expect(name(b.id)).toBe('Olive oil');
  });
  it('a clash refuses only its own row', () => {
    add('Soda');
    const a = add('Zevia soda 12pk', 'ZEVIA SODA 12PK'), b = add('Ks olive oil lt', 'KS OLIVE OIL LT');
    const out = st().tidyGroceryNames([{ id: a.id, n: 'soda' }, { id: b.id, n: 'Olive oil' }]);
    expect(out.done).toEqual([b.id]);
    expect(out.refused).toEqual([{ id: a.id, reason: 'That item is already in this store’s list.' }]);
    expect(name(a.id)).toBe('Zevia soda 12pk'); expect(food(a).n).toBe('Zevia soda 12pk');
    expect(st().removed).toMatchObject({ text: '1 item' });
  });
  it('Undo leaves an item renamed again meanwhile', () => {
    const a = add('Zevia soda 12pk', 'ZEVIA SODA 12PK'), b = add('Ks olive oil lt', 'KS OLIVE OIL LT');
    st().tidyGroceryNames([{ id: a.id, n: 'Soda' }, { id: b.id, n: 'Olive oil' }]);
    st().updateGroceryItem(a.id, { n: 'Fizzy' });
    st().undoRemoved();
    expect(name(a.id)).toBe('Fizzy'); expect(name(b.id)).toBe('Ks olive oil lt');
  });
  it('Save takes the marker off a renamed item, Undo puts it back, and the count says what Undo skipped', () => {
    const a = add('Zevia soda 12pk', 'ZEVIA SODA 12PK'), b = add('Ks olive oil lt', 'KS OLIVE OIL LT');
    expect(a.tidy).toBe('receipt');
    st().tidyGroceryNames([{ id: a.id, n: 'Soda' }, { id: b.id, n: 'Olive oil' }]);
    expect(st().grocery.items.find(i => i.id === a.id)!.tidy).toBeUndefined();
    st().updateGroceryItem(b.id, { n: 'Oil' });
    st().undoRemoved();
    expect(st().grocery.items.find(i => i.id === a.id)!.tidy).toBe('receipt');
    expect(name(b.id)).toBe('Oil');
  });
  it('a rename elsewhere (Edit) confirms the item; Looks fine clears the marker without renaming; an unmarked item is untouched', () => {
    const a = add('Zevia soda 12pk', 'ZEVIA SODA 12PK'), b = add('Eggs lrg', 'EGGS LRG'), c = add('Rice', undefined, false);
    expect(c.tidy).toBeUndefined();
    st().updateGroceryItem(a.id, { n: 'Soda' });
    expect(st().grocery.items.find(i => i.id === a.id)!.tidy).toBeUndefined();
    st().confirmGroceryTidy([b.id, c.id]);
    expect(st().grocery.items.find(i => i.id === b.id)!.tidy).toBeUndefined();
    expect(name(b.id)).toBe('Eggs lrg');
  });
  it('offers no Undo when nothing was renamed', () => {
    const out = st().tidyGroceryNames([{ id: 'nope', n: 'x' }]);
    expect(out.refused).toHaveLength(1); expect(st().removed).toBeNull();
  });
});
