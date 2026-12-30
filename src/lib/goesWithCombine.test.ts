import { describe, expect, it } from 'vitest';
import type { Recipe } from '../types.ts';
import { combineSeed, entryChanged, replacesText, withMealOf } from './goesWithCombine.js';
import { plateEntry } from './plateTotals.js';

const food = (id: string, n: string, kcal: number, p: number, extra: Partial<Recipe> = {}): Recipe => ({ id, n, cat: 'ready', type: 'ingredient', ing: [], steps: [], kcal, p, ...extra });
const cereal = food('cereal', 'Cereal', 150, 3, { unit: 'cup' });
const milk = food('milk', 'Milk', 100, 8, { usual: 1.5, unit: 'cup' });

describe('combineSeed', () => {
  it('opens with the food just logged at the logged amount, then the partner at its usual amount', () => {
    const lines = combineSeed(cereal, 2, milk)!;
    expect(lines.map(l => [l.n, l.from, l.q])).toEqual([['Cereal', 'cereal', 2], ['Milk', 'milk', 1.5]]);
    const made = plateEntry('2026-10-29', '', lines);
    expect(made).toMatchObject({ entry: { n: 'Cereal with Milk', kcal: 450, p: 18 } });
    expect('entry' in made && made.entry.parts).toHaveLength(2);
  });
  it('is null (no chip) when the logged amount does not fit a part, or a food has no numbers', () => {
    expect(combineSeed(cereal, 101, milk)).toBeNull();
    expect(combineSeed(cereal, 0.25, milk)).toBeNull();
    expect(combineSeed(cereal, 1, { ...milk, kcal: undefined, p: undefined })).toBeNull();
    expect(combineSeed({ ...cereal, kcal: undefined, p: undefined }, 1, milk)).toBeNull();
  });
});

describe('the replacement entry', () => {
  it('takes the single entry’s meal; no meal stays no meal', () => {
    const e = { d: '2026-10-29', n: 'x', kcal: 1, p: 1 };
    expect(withMealOf(e, { s: 'lunch' })).toEqual({ ...e, s: 'lunch' });
    expect(withMealOf(e, {})).toBe(e);
  });
  it('says what it replaces', () => { expect(replacesText({ n: 'Cereal' })).toBe('Replaces Cereal'); });
});

describe('entryChanged', () => {
  const seed = combineSeed(cereal, 2, milk)!; // cereal 2 cups = 300 kcal
  it('is false for the entry as logged, even a calorie off from rounding', () => {
    expect(entryChanged({ kcal: 300 }, seed)).toBe(false);
    expect(entryChanged({ kcal: 301 }, seed)).toBe(false);
  });
  it('is true once its calories moved (Less, More, Edit, another tab)', () => {
    expect(entryChanged({ kcal: 150 }, seed)).toBe(true);
    expect(entryChanged({ kcal: 450 }, seed)).toBe(true);
  });
  it('is false with no seed line to compare', () => { expect(entryChanged({ kcal: 5 }, [])).toBe(false); });
});
