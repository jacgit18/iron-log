import { describe, expect, it } from 'vitest';
import type { Recipe } from '../types.ts';
import type { MealDraftEvent } from '../shared/mealDraft.js';
import { mealCardRows, mealDraftSeed } from './mealDraftSeed.js';
import { plateTotal } from './plateTotals.js';

const food = (id: string, n: string, kcal: number, p: number, extra: Partial<Recipe> = {}): Recipe => ({ id, n, cat: 'ready', type: 'ingredient', ing: [], steps: [], kcal, p, ...extra });
const cereal = food('cereal', 'Cereal', 150, 3, { unit: 'bowl' });
const milk = food('milk', 'Milk', 100, 8, { unit: 'cup' });
const banana = food('banana', 'Banana', 105, 1, { unit: 'banana' });
const recipes = [cereal, milk, banana];
const draft = (lines: [string, number][]): MealDraftEvent => ({ lines: lines.map(([id, amount]) => ({ id, amount })), notSaved: [] });

describe('mealDraftSeed', () => {
  it('builds each line from the saved food, so the total is the foods\' own numbers times the amounts, never the model\'s', () => {
    const { lines, left } = mealDraftSeed(draft([['cereal', 1], ['milk', 1], ['banana', 2]]), recipes);
    expect(left).toEqual([]);
    expect(lines.map(l => [l.from, l.q])).toEqual([['cereal', 1], ['milk', 1], ['banana', 2]]);
    expect(plateTotal(lines)).toMatchObject({ kcal: 150 + 100 + 210, p: 3 + 8 + 2 });
  });
  it('leaves out a food that is gone, has no numbers or whose amount does not fit, and names it', () => {
    const noNumbers = food('plain', 'Plain', 0, 0, { kcal: undefined, p: undefined });
    const { lines, left } = mealDraftSeed(draft([['cereal', 1], ['gone', 1], ['plain', 1], ['milk', 101]]), [...recipes, noNumbers]);
    expect(lines.map(l => l.from)).toEqual(['cereal']);
    expect(left).toEqual(['a food that is no longer saved', 'Plain', 'Milk']);
  });
  it('gives no lines when every food is unusable', () => {
    expect(mealDraftSeed(draft([['gone', 1]]), recipes).lines).toEqual([]);
  });
});

describe('mealCardRows', () => {
  it('shows each food with its amount in its own unit and no calorie figure', () => {
    const { rows, unusable } = mealCardRows(draft([['cereal', 1], ['banana', 2], ['milk', 0.5]]), recipes);
    expect(rows.map(r => `${r.name}: ${r.amount}`)).toEqual(['Cereal: 1 bowl', 'Banana: 2 bananas', 'Milk: 0.5 cups']);
    expect(JSON.stringify(rows)).not.toMatch(/kcal|calorie/i);
    expect(unusable).toEqual([]);
  });
});
