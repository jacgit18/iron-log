import { describe, expect, it } from 'vitest';
import type { DietEntry, Recipe, RecipeIngredient } from '../types.ts';
import { ateEntry } from './dietLog.js';
import { mealParts, withMealParts } from './mealParts.js';
import { mealRollup } from './mealRollup.js';

const food = (id: string, n: string, kcal: number, p: number, extra: Partial<Recipe> = {}): Recipe => ({ id, n, cat: 'ready', type: 'ingredient', ing: [], steps: [], kcal, p, ...extra });
const line = (r: Recipe, q: number): RecipeIngredient => ({ n: r.n, rid: r.id, q });
// A saved meal as the store keeps it: its own kcal and p are the roll-up (settleMeals).
const mealOf = (id: string, ing: RecipeIngredient[], all: Recipe[], extra: Partial<Recipe> = {}): Recipe => {
  const m: Recipe = { id, n: 'Cereal bowl', cat: 'breakfast', ing, steps: [], ...extra };
  const r = mealRollup(m, all)!;
  return { ...m, kcal: r.per.kcal, p: r.per.p, ...(r.per.c !== undefined ? { c: r.per.c } : {}), ...(r.per.f !== undefined ? { f: r.per.f } : {}) };
};
const oats = food('oats', 'Oat cereal', 150, 5, { c: 27, f: 3, unit: 'cup' });
const milk = food('milk', 'Whole milk', 150, 8, { c: 12, f: 8 });

describe('mealParts', () => {
  const bowl = mealOf('bowl', [line(oats, 1.5), line(milk, 1)], [oats, milk]);
  const all = [oats, milk, bowl];
  it('keeps one part per counted line, at its amount and numbers', () => {
    expect(mealParts(bowl, all, 1)).toEqual([
      { n: 'Oat cereal', from: 'oats', q: 1.5, u: 'cup', kcal: 225, p: 7.5, c: 40.5, f: 4.5 },
      { n: 'Whole milk', from: 'milk', q: 1, kcal: 150, p: 8, c: 12, f: 8 },
    ]);
  });
  it('multiplies by the portions and divides by the meal servings', () => {
    expect(mealParts(bowl, all, 2)![0]).toMatchObject({ q: 3, kcal: 450 });
    const four = mealOf('four', [line(oats, 4), line(milk, 4)], [oats, milk], { servings: 4 });
    expect(mealParts(four, [oats, milk, four], 2)).toEqual([expect.objectContaining({ q: 2, kcal: 300 }), expect.objectContaining({ q: 2, kcal: 300 })]);
  });
  it('keeps a fraction of a line for a meal that makes several servings, numbers following the stored amount', () => {
    const four = mealOf('four', [line(oats, 1), line(milk, 2)], [oats, milk], { servings: 4 });
    expect(mealParts(four, [oats, milk, four], 1)).toEqual([expect.objectContaining({ q: 0.25, kcal: 38 }), expect.objectContaining({ q: 0.5, kcal: 75 })]);
    const three = mealOf('three', [line(oats, 1)], [oats], { servings: 3 });
    const part = mealParts(three, [oats, three], 1)![0]!;
    expect(part.q).toBe(0.33); expect(part.kcal).toBe(50); // 150 x 0.33, so kcal / q gives back the same per-unit numbers
  });
  it('logs a many-serving meal with its parts through withMealParts', () => {
    const four = mealOf('four', [line(oats, 1), line(milk, 2)], [oats, milk], { servings: 4 });
    const e = (ateEntry(four, 1, '2026-12-30', '2026-12-30') as { entry: Omit<DietEntry, 'id'> }).entry;
    expect(withMealParts(e, [oats, milk, four]).parts).toHaveLength(2);
  });
  it('makes a nested meal one part with its rolled-up numbers', () => {
    const outer = mealOf('outer', [line(bowl, 2), line(milk, 1)], all);
    const parts = mealParts(outer, [...all, outer], 1)!;
    expect(parts).toHaveLength(2);
    expect(parts[0]).toMatchObject({ n: 'Cereal bowl', from: 'bowl', q: 2, kcal: 750 });
  });
  it('counts a sauce link with an amount, leaves out a line that needs numbers or a deleted food', () => {
    const mayo = food('mayo', 'Mayo', 90, 0, { cat: 'sauces' });
    const bare = food('bare', 'Bare', 0, 0); delete bare.kcal; delete bare.p;
    const m = mealOf('m', [line(oats, 1), line(mayo, 1), line(bare, 1), { n: 'Gone', rid: 'gone', q: 1 }, { n: 'a pinch of salt' }], [oats, mayo, bare]);
    expect(mealParts(m, [oats, mayo, bare, m], 1)!.map(x => x.from)).toEqual(['oats', 'mayo']);
  });
  it('is null for the person’s own numbers, no linked lines, 11 lines or an amount out of range', () => {
    expect(mealParts({ ...bowl, own: true }, all, 1)).toBeNull();
    expect(mealParts({ ...bowl, ing: [{ n: 'Rice', q: undefined as never }] }, all, 1)).toBeNull();
    const many = Array.from({ length: 11 }, (_, i) => food(`f${i}`, `F${i}`, 10, 1));
    const big = mealOf('big', many.map(f => line(f, 1)), many);
    expect(mealParts(big, [...many, big], 1)).toBeNull();
    expect(mealParts(mealOf('o', [line(oats, 60)], [oats]), [oats], 2)).toBeNull(); // 120 of a food is over the amount limit
  });
});

describe('withMealParts', () => {
  const bowl = mealOf('bowl', [line(oats, 1.5), line(milk, 1)], [oats, milk]);
  const all = [oats, milk, bowl];
  const logged = (x: number): Omit<DietEntry, 'id'> => (ateEntry(bowl, x, '2026-12-30', '2026-12-30') as { entry: Omit<DietEntry, 'id'> }).entry;
  it('adds parts to a logged saved meal and leaves its totals as they were', () => {
    for (const x of [1, 2, 0.5]) {
      const e = logged(x), out = withMealParts(e, all);
      expect(out.parts).toHaveLength(2);
      expect({ ...out, parts: undefined }).toEqual({ ...e, parts: undefined });
      expect(Math.abs(out.parts!.reduce((a, q) => a + q.kcal, 0) - e.kcal)).toBeLessThanOrEqual(2);
    }
  });
  it('leaves any other entry exactly as it is', () => {
    const e = logged(1);
    expect(withMealParts({ ...e, kcal: e.kcal + 50 }, all)).toEqual({ ...e, kcal: e.kcal + 50 }); // typed totals
    expect(withMealParts({ d: e.d, n: 'Rice', kcal: 200, p: 4 }, all)).toEqual({ d: e.d, n: 'Rice', kcal: 200, p: 4 }); // no recipe link
    expect(withMealParts({ ...e, from: 'oats' }, all)).toEqual({ ...e, from: 'oats' }); // a plain food
    expect(withMealParts(e, [oats, milk, { ...bowl, own: true }])).toEqual(e); // own numbers
    expect(withMealParts(e, [oats, milk])).toEqual(e); // the meal is gone
    const kept = { ...e, parts: [{ n: 'A', q: 1, kcal: 1, p: 1 }] };
    expect(withMealParts(kept, all)).toBe(kept);
  });
});
