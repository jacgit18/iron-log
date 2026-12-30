import { describe, expect, it } from 'vitest';
import type { Recipe } from '../types.ts';
import { sameParts, plateToRecipe, defaultName, hasLine, lineFromFood, linesFromParts, macroText, partOf, plateChoices, plateEntry, platePatch, plateName, plateTotal, stepLine, type PlateLine } from './plateTotals.js';
import { mealRollup } from './mealRollup.js';
import { normDietEntry } from '../shared/diet.js';

const food = (id: string, n: string, kcal: number, p: number, extra: Partial<Recipe> = {}): Recipe => ({ id, n, cat: 'ready', type: 'ingredient', ing: [], steps: [], kcal, p, ...extra });
const bread = food('bread', 'Bread', 80, 3, { c: 15, f: 1, unit: 'slice', usual: 2 });
const turkey = food('turkey', 'Turkey', 60, 12, { c: 0, f: 1 });
const mayo = food('mayo', 'Mayo', 90, 0, { cat: 'sauces', c: 0, f: 10 });
const bare = food('bare', 'Mystery', 0, 0, {});
const noNums: Recipe = { id: 'nn', n: 'Plain', cat: 'ready', ing: [], steps: [] };
const all = [bread, turkey, mayo, bare, noNums];

const lines = (...rs: [Recipe, number?][]): PlateLine[] => rs.map(([r, q]) => ({ ...lineFromFood(r)!, ...(q !== undefined ? { q } : {}) }));

describe('plateChoices', () => {
  it('lists foods, meals and sauces apart, and marks a food with no numbers', () => {
    const c = plateChoices(all);
    expect(c.sauces.map(x => x.food.id)).toEqual(['mayo']);
    expect(c.foods.map(x => x.food.id)).toContain('bread');
    expect(c.foods.find(x => x.food.id === 'nn')?.needsNumbers).toBe(true);
    expect(c.foods.find(x => x.food.id === 'bread')?.needsNumbers).toBe(false);
  });
});

describe('lineFromFood', () => {
  it('starts at the usual amount, and refuses a food with no numbers', () => {
    expect(lineFromFood(bread)!.q).toBe(2);
    expect(lineFromFood(turkey)!.q).toBe(1);
    expect(lineFromFood(noNums)).toBeNull();
  });
  it('allows a 0 kcal food', () => { expect(lineFromFood(bare)).not.toBeNull(); });
});

describe('plateTotal', () => {
  it('matches mealRollup for the same parts', () => {
    const ls = lines([bread, 2], [turkey, 1], [mayo, 0.5]);
    const draft = { ing: ls.map(l => ({ n: l.n, rid: l.from!, q: l.q })) };
    const r = mealRollup(draft, all)!.per, t = plateTotal(ls)!;
    expect(t.kcal).toBe(r.kcal);
    expect(t.p).toBe(r.p);
    expect(t.c).toBe(r.c);
    expect(t.f).toBe(r.f);
    expect(t.kcal).toBe(2 * 80 + 60 + 45);
  });
  it('leaves out carbs and fat when a part lacks them', () => {
    const ls = lines([bread], [food('x', 'X', 100, 5)]);
    const t = plateTotal(ls)!;
    expect(t.c).toBeUndefined();
    expect(t.f).toBeUndefined();
    expect(macroText(t)).toBe(`Protein ${t.p} g`);
  });
  it('vitamins and minerals only when every part lists them (rollup rule)', () => {
    const a = food('a', 'A', 100, 5, { micro: { iron: 2, zinc: 1 } }), b = food('b', 'B', 50, 2, { micro: { iron: 1 } }), c = food('c', 'C', 10, 1);
    const ab = lines([a, 2], [b, 1]);
    const draft = { ing: ab.map(l => ({ n: l.n, rid: l.from!, q: l.q })) };
    expect(plateTotal(ab)!.micro).toEqual(mealRollup(draft, [a, b])!.per.micro);
    expect(plateTotal(ab)!.micro).toEqual({ iron: 5 });
    expect(plateTotal(lines([a], [c]))!.micro).toBeUndefined();
  });
  it('needs no protein, carb or vegetable: a single part and a 0 protein plate are fine', () => {
    expect(plateTotal(lines([mayo]))).toMatchObject({ kcal: 90, p: 0 });
    expect(plateEntry('2026-12-30', '', lines([bread]))).toHaveProperty('entry');
  });
  it('refuses no lines and more than 10', () => {
    expect(plateTotal([])).toBeNull();
    expect(plateEntry('2026-12-30', '', [])).toEqual({ error: 'Add at least one food.' });
    const eleven = Array.from({ length: 11 }, () => lineFromFood(bread)!);
    expect(plateEntry('2026-12-30', '', eleven)).toEqual({ error: 'A combination can hold 10 foods.' });
  });
  it('refuses an amount whose total does not fit', () => {
    const big = food('big', 'Big', 5000, 5);
    expect(plateEntry('2026-12-30', '', lines([big, 3]))).toHaveProperty('error');
  });
});

describe('names', () => {
  it('one part uses its name, two read A with B, three or more A with B and C', () => {
    expect(defaultName(['Oats'])).toBe('Oats');
    expect(defaultName(['Oats', 'Milk'])).toBe('Oats with Milk');
    expect(defaultName(['Bread', 'Turkey', 'Mayo'])).toBe('Bread with Turkey and Mayo');
    expect(defaultName(['A', 'B', 'C', 'D'])).toBe('A with B, C and D');
  });
  it('is cut to the limit, and a blank typed name falls back', () => {
    expect(defaultName(['x'.repeat(60), 'y'.repeat(60)]).length).toBeLessThanOrEqual(80);
    expect(plateName('  ', [{ n: 'Oats' }])).toBe('Oats');
    expect(plateName(' My lunch ', [{ n: 'Oats' }])).toBe('My lunch');
    expect(plateName('', [])).toBeNull();
  });
});

describe('plateEntry and platePatch', () => {
  it('one entry whose totals are the parts sum, with parts, and it survives the cleaner', () => {
    const ls = lines([bread, 2], [turkey]);
    const r = plateEntry('2026-12-30', '', ls);
    if (!('entry' in r)) throw new Error('no entry');
    expect(r.entry.n).toBe('Bread with Turkey');
    expect(r.entry.kcal).toBe(r.entry.parts!.reduce((a, x) => a + x.kcal, 0));
    expect(r.entry.from).toBeUndefined();
    expect(r.entry.x).toBeUndefined();
    const kept = normDietEntry({ id: 'e1', ...r.entry });
    expect(kept?.parts).toEqual(r.entry.parts);
  });
  it('platePatch rewrites name, totals and parts, clearing an amount a part lacks', () => {
    const r = platePatch('', lines([bread], [food('x', 'X', 100, 5)]));
    if (!('patch' in r)) throw new Error('no patch');
    expect(r.patch.c).toBeNull();
    expect(r.patch.x).toBeNull(); // the amounts are typed per food now, so the old portion count is cleared
    expect(r.patch.from).toBeNull(); // and the entry no longer is that saved meal
    expect(r.patch.parts).toHaveLength(2);
  });
});

describe('stepLine and reopened lines', () => {
  it('steps by half inside 0.5 and the line max', () => {
    expect(stepLine({ q: 1, max: 10 }, 1)).toBe(1.5);
    expect(stepLine({ q: 0.5, max: 10 }, -1)).toBeNull();
    expect(stepLine({ q: 10, max: 10 }, 1)).toBeNull();
  });
  it('reopens parts unchanged, and a deleted food keeps its snapshot marked gone', () => {
    const r = plateEntry('2026-12-30', '', lines([bread, 2], [turkey]));
    if (!('entry' in r)) throw new Error('no entry');
    const back = linesFromParts(r.entry.parts!, [bread]);
    expect(back.map(l => l.gone)).toEqual([undefined, true]);
    expect(back.map(l => partOf(l))).toEqual(r.entry.parts);
    expect(plateTotal(back)!.kcal).toBe(r.entry.kcal);
    expect(hasLine(back, 'turkey')).toBe(true);
  });
  it('a snapshot line rescales from its stored numbers', () => {
    const [l] = linesFromParts([{ n: 'Old', q: 2, kcal: 200, p: 10 }], []);
    expect(partOf({ ...l!, q: 3 })).toMatchObject({ kcal: 300, p: 15, q: 3 });
  });
  it('worst case: 20 entries of 10 parts stay well under the payload limit', () => {
    const e = plateEntry('2026-12-30', 'x'.repeat(80), Array.from({ length: 10 }, (_, i) => ({ ...lineFromFood(food(`f${i}`, 'N'.repeat(80), 100, 5, { c: 5, f: 5 }))! })));
    if (!('entry' in e)) throw new Error('no entry');
    expect(JSON.stringify(e.entry).length * 20).toBeLessThan(200_000);
  });
});

describe('plateToRecipe (Save as meal)', () => {
  it('links every saved food with rid and q, and rolls up to the plate total', () => {
    const ls = lines([bread, 2], [turkey]);
    const draft = plateToRecipe('', ls, all)!;
    expect(draft.ing).toEqual([{ n: 'Bread', rid: 'bread', q: 2 }, { n: 'Turkey', rid: 'turkey', q: 1 }]);
    expect(draft.n).toBe('Bread with Turkey');
    expect(mealRollup(draft, all)!.per.kcal).toBe(plateTotal(ls)!.kcal);
  });
  it('a name another recipe has gets (saved)', () => {
    expect(plateToRecipe('Bread', lines([bread]), all)!.n).toBe('Bread (saved)');
  });
  it('a sauce is not a part of a meal: the meal keeps the typed totals and names the foods', () => {
    const d = plateToRecipe('Sandwich', lines([bread, 2], [mayo]), all)!;
    expect(d.ing.every(i => i.rid === undefined)).toBe(true);
    expect(d).toMatchObject({ kcal: 250, p: 6 });
  });
});

describe('review fixes', () => {
  it('a reopened line keeps its food\'s unit, plural and limit, and sameParts sees an untouched list', () => {
    const egg = food('egg', 'Egg', 70, 6, { unit: 'goose', plural: 'geese', usual: 1 });
    const r = plateEntry('2026-12-30', '', lines([egg, 2]));
    if (!('entry' in r)) throw new Error('no entry');
    const back = linesFromParts(r.entry.parts!, [egg]);
    expect(back[0]).toMatchObject({ unit: 'goose', plural: 'geese' });
    expect(back[0]!.max).toBeGreaterThanOrEqual(2);
    expect(sameParts(back, r.entry.parts)).toBe(true);
    expect(sameParts([{ ...back[0]!, q: 3 }], r.entry.parts)).toBe(false);
  });
  it('Save as a meal falls back to typed totals when the foods nest too deep to link', () => {
    const l1 = food('l1', 'L1', 10, 1), l2: Recipe = { ...food('l2', 'L2', 10, 1), ing: [{ n: 'L1', rid: 'l1', q: 1 }] };
    const l3: Recipe = { ...food('l3', 'L3', 10, 1), ing: [{ n: 'L2', rid: 'l2', q: 1 }] }, l4: Recipe = { ...food('l4', 'L4', 10, 1), ing: [{ n: 'L3', rid: 'l3', q: 1 }] };
    const d = plateToRecipe('Deep', lines([l4]), [l1, l2, l3, l4])!;
    expect(d.ing.every(i => i.rid === undefined)).toBe(true);
  });
});
