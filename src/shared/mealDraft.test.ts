import { describe, expect, it } from 'vitest';
import type { Recipe } from '../types.ts';
import { cleanMealDraft, findSavedFoods, foodFact, MAX_DRAFT_LINES, readMealEvent } from './mealDraft.js';

const food = (id: string, n: string, extra: Partial<Recipe> = {}): Recipe => ({ id, n, cat: 'ready', type: 'ingredient', ing: [], steps: [], kcal: 100, p: 5, ...extra });
const milks = [food('m1', 'Whole milk', { unit: 'cup' }), food('m2', 'Oat milk', { unit: 'cup', usual: 1.5 }), food('b', 'Banana', { unit: 'banana' }), food('x', 'Plain', { kcal: undefined, p: undefined })];
const today = '2026-12-20';
const shown = new Set(['m1', 'b']);

describe('findSavedFoods', () => {
  it('returns the saved foods whose name contains the word, singular and without case, with the id, unit and usual amount only', () => {
    const { results, shown: ids } = findSavedFoods(milks, ['Milks', 'banana']);
    expect(results[0]).toEqual({ word: 'Milks', matches: [{ id: 'm1', name: 'Whole milk', unit: 'cup', usual: 1 }, { id: 'm2', name: 'Oat milk', unit: 'cup', usual: 1.5 }] });
    expect(ids).toEqual(['m1', 'm2', 'b']);
  });
  it('carries no number about the food (no calories, protein or any macro), and marks one with no numbers', () => {
    const out = JSON.stringify(findSavedFoods(milks, ['plain', 'milk']).results);
    expect(out).not.toMatch(/kcal|"p"|protein|calorie/);
    expect(foodFact(milks[3]!)).toMatchObject({ needsNumbers: true });
    expect(foodFact(milks[0]!)).not.toHaveProperty('needsNumbers');
    expect(foodFact(food('s', 'Almonds'))).toMatchObject({ unit: 'none (servings)' });
  });
  it('allows 6 words and 8 matches a word, and ignores what is not a text', () => {
    const many = Array.from({ length: 12 }, (_, i) => food(`f${i}`, `Milk ${i}`));
    expect(findSavedFoods(many, ['milk']).results[0]!.matches).toHaveLength(8);
    expect(findSavedFoods(many, ['a1', 'b2', 'c3', 'd4', 'e5', 'f6', 'g7']).results).toHaveLength(6);
    expect(findSavedFoods(many, 'milk').results).toEqual([]);
    expect(findSavedFoods(many, [3, null, '']).results).toEqual([]);
  });
});

describe('cleanMealDraft', () => {
  const item = (food_id: string, amount: unknown) => ({ food_id, amount });
  it('keeps only ids the lookup showed, once each, amounts to the nearest half between 0.5 and 100', () => {
    const { event, dropped } = cleanMealDraft({ items: [item('m1', 1.2), item('b', 2), item('nope', 1), item('b', 3), item('m1', 0.1), item('m1', 101)] }, shown, today);
    expect(event?.lines).toEqual([{ id: 'm1', amount: 1 }, { id: 'b', amount: 2 }]);
    expect(dropped).toBe(4);
  });
  it('makes no draft (null) when no line is kept, and never reads a number from anything but amount', () => {
    expect(cleanMealDraft({ items: [] }, shown, today).event).toBeNull();
    expect(cleanMealDraft({ items: [item('unicorn', 1)] }, shown, today)).toEqual({ event: null, dropped: 1 });
    expect(cleanMealDraft('x', shown, today).event).toBeNull();
    const all = new Set(Array.from({ length: 12 }, (_, i) => `f${i}`));
    const out = cleanMealDraft({ items: [...all].map(id => ({ food_id: id, amount: 1, kcal: 999 })) }, all, today);
    expect(out.event!.lines).toHaveLength(MAX_DRAFT_LINES);
    expect(out.dropped).toBe(2);
    expect(JSON.stringify(out.event)).not.toContain('999');
  });
  it('keeps a slot from the list, a day from today back 7 days (never the future), a trimmed name and up to 6 names not saved', () => {
    const base = { items: [item('b', 1)] };
    expect(cleanMealDraft({ ...base, slot: 'lunch', day: '2026-12-19', name: '  Lunch  \n bowl ' , notSaved: ['kimchi', '', 7, 'x'.repeat(100)] }, shown, today).event).toMatchObject({ slot: 'lunch', day: '2026-12-19', name: 'Lunch bowl', notSaved: ['kimchi', 'x'.repeat(60)] });
    expect(cleanMealDraft({ ...base, day: '2026-12-21' }, shown, today).event).not.toHaveProperty('day');
    expect(cleanMealDraft({ ...base, day: '2026-12-13' }, shown, today).event).toHaveProperty('day', '2026-12-13');
    expect(cleanMealDraft({ ...base, day: '2026-12-12' }, shown, today).event).not.toHaveProperty('day');
    expect(cleanMealDraft({ ...base, day: '2026-02-30', slot: 'brunch' }, shown, today).event).toEqual({ lines: [{ id: 'b', amount: 1 }], notSaved: [] });
    expect(cleanMealDraft({ ...base, notSaved: Array.from({ length: 9 }, (_, i) => `f${i}`) }, shown, today).event!.notSaved).toHaveLength(6);
  });
});

describe('readMealEvent', () => {
  it('reads back what cleanMealDraft made, and refuses a bad shape without throwing', () => {
    const event = cleanMealDraft({ items: [{ food_id: 'b', amount: 2 }], slot: 'dinner', notSaved: ['kimchi'] }, shown, today).event!;
    expect(readMealEvent(JSON.parse(JSON.stringify(event)))).toEqual(event);
    for (const bad of [null, 'x', [], {}, { lines: [] }, { lines: [{ id: 'a', amount: 0.2 }] }, { lines: [{ id: 'a', amount: 'x' }] }, { lines: Array.from({ length: 11 }, () => ({ id: 'a', amount: 1 })) }]) expect(readMealEvent(bad)).toBeNull();
  });
});

describe('findSavedFoods: one-letter words', () => {
  it('ignores a word shorter than two characters', () => {
    expect(findSavedFoods([food('m1', 'Whole milk')], ['a', ' ']).results).toEqual([]);
  });
});
