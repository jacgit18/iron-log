import { describe, expect, it } from 'vitest';
import type { DietEntry, Grocery, GroceryItem, GroceryMonth, Recipe } from '../types.ts';
import { dayTotals } from '../lib/dietPlan.js';
import { plannedShoppingIds, shoppingNeed } from '../lib/weekShopping.js';
import { MAX_TO_BUY, planDays, planFacts, type PlanInput } from './assistantPlan.js';

// Today is Wednesday 2026-12-23.
const today = '2026-12-23';
const ing = (n: string): Recipe['ing'][number] => ({ n });
const food = (id: string, n: string, extra: Partial<Recipe> = {}): Recipe => ({ id, n, cat: 'ready', uses: ['meal'], ing: [], steps: [], kcal: 100, p: 5, ...extra });
const chicken = food('r1', 'Chicken bowl', { kcal: 500, p: 40, cat: 'protein', ing: [ing('chicken breast'), ing('rice')] });
const pasta = food('r2', 'Pasta', { kcal: 600, p: 20, cat: 'protein', ing: [ing('spaghetti')] });
const yogurt = food('r3', 'Greek yogurt', { kcal: 150, p: 20, unit: 'cup' });
const recipes = [chicken, pasta, yogurt];
const NO_MONTH: GroceryMonth = { lines: {}, pulled: [] };
const item = (id: string, n: string): GroceryItem => ({ id, n, store: 's', qty: 1, cents: null, every: false, out: false });
const grocery = (items: GroceryItem[] = []): Grocery => ({ stores: ['s'], items });
const entry = (id: string, d: string): DietEntry => ({ id, d, n: `secret ${id}`, kcal: 1, p: 1 });
const at = (day: string, id: string, extra: object = {}) => ({ [day]: [{ k: 'r' as const, id, p: true as const, ...extra }] });
const input = (over: Partial<PlanInput> = {}): PlanInput => ({ diet: {}, entries: [], recipes, grocery: grocery(), month: NO_MONTH, today, ...over });

describe('planFacts', () => {
  const plan = {
    '2026-12-23': [{ k: 'r' as const, id: 'r1', p: true as const, x: 1, s: 'dinner' as const }],
    '2026-12-24': [{ k: 'r' as const, id: 'r1', p: true as const, x: 1 }, { k: 'r' as const, id: 'r3', p: true as const, x: 2 }],
    '2026-12-26': [{ k: 'r' as const, id: 'r1', p: true as const, x: 2 }],
  };

  it('lists each day with its items and the same planned figures as the board (dayTotals)', () => {
    const f = planFacts(input({ diet: { plan } }), 7);
    expect(f.days.map(d => d.day)).toEqual(['2026-12-23', '2026-12-24', '2026-12-26']);
    const board = dayTotals(plan['2026-12-24'], recipes, [], {});
    expect(f.days[1]).toMatchObject({ plannedKcal: Math.round(board.kcal), plannedProtein: board.protein, withoutNumbers: 0 });
    expect(f.days[0]!.items).toEqual([{ name: 'Chicken bowl', slot: 'dinner', amount: '1 portion', planned: true, eaten: false }]);
    expect(f.days[1]!.items[1]).toMatchObject({ name: 'Greek yogurt', amount: '2 cups' });
  });
  it('batch view: a recipe planned on 3 days at 1, 1 and 2 portions is 4 portions on 3 days', () => {
    const f = planFacts(input({ diet: { plan } }), 7);
    expect(f.prep.find(p => p.name === 'Chicken bowl')).toEqual({ name: 'Chicken bowl', portions: 4, amount: '4 portions', days: ['2026-12-23', '2026-12-24', '2026-12-26'], dayCount: 3 });
    expect(f.prep.filter(p => p.name === 'Chicken bowl')).toHaveLength(1);
  });
  it('toBuy equals the names Week to Shopping would add, with the count already on Shopping', () => {
    const g = grocery([item('g1', 'Rice')]);
    const f = planFacts(input({ diet: { plan }, grocery: g }), 7);
    const ids = plannedShoppingIds({ plan }, ['2026-12-23', '2026-12-24', '2026-12-26'], today, recipes, []);
    expect(f.toBuy.names).toEqual(['chicken breast']);
    expect(f.toBuy.names.length).toBe(shoppingNeed(ids, recipes, g, NO_MONTH));
    expect(f.toBuy.alreadyOnShopping).toBe(1);
    expect(f.toBuy.more).toBe(0);
  });
  it('an eaten item, a past day and a saved meal add nothing to toBuy; an eaten item is not in prep', () => {
    const diet = { plan: { ...at('2026-12-22', 'r2'), ...at(today, 'r1', { e: ['x1'] }), '2026-12-24': [{ k: 'm' as const, id: 'm1', p: true as const }] }, meals: [{ id: 'm1', n: 'Saved lunch', items: [{ n: 'a', kcal: 100, p: 1 }] }] };
    const f = planFacts(input({ diet: diet as never, entries: [entry('x1', today)] }), 7);
    expect(f.toBuy.names).toEqual([]);
    expect(f.prep).toEqual([]);
    expect(f.days.map(d => d.day)).toEqual(['2026-12-23', '2026-12-24']); // the past day is not shown
    expect(f.days[0]!.items[0]).toMatchObject({ name: '(eaten)', eaten: true });
    expect(f.days[0]).toMatchObject({ plannedKcal: 0, plannedProtein: 0 });
  });
  it('an empty plan says nothing is planned and invents nothing', () => {
    const f = planFacts(input(), undefined);
    expect(f).toMatchObject({ days: [], prep: [], nothingShown: true, toBuy: { names: [], count: 0, more: 0, alreadyOnShopping: 0 } });
  });
  it('a removed recipe is listed as removed, with no numbers and no ingredients', () => {
    const f = planFacts(input({ diet: { plan: at(today, 'gone') } }), 3);
    expect(f.days[0]!.items).toEqual([{ name: '(removed)', amount: '', planned: true, eaten: false, removed: true }]);
    expect(f.days[0]).toMatchObject({ plannedKcal: 0, plannedProtein: 0, withoutNumbers: 1 });
    expect(f.prep).toEqual([]);
    expect(f.toBuy.names).toEqual([]);
  });
  it('a recipe with no numbers is listed and counted as without numbers', () => {
    const bare = food('r9', 'Mystery stew', { kcal: undefined, p: undefined, cat: 'protein', ing: [ing('beans')] });
    const f = planFacts(input({ recipes: [bare], diet: { plan: at(today, 'r9') } }), 1);
    expect(f.days[0]).toMatchObject({ plannedKcal: 0, withoutNumbers: 1 });
    expect(f.toBuy.names).toEqual(['beans']);
  });
  it('an item not marked planned is listed as not planned, adds no figures or prep, but its ingredients are in toBuy (as Week to Shopping buys them); the window ends after the days asked', () => {
    const diet = { plan: { [today]: [{ k: 'r' as const, id: 'r1' }], '2026-12-30': [{ k: 'r' as const, id: 'r2', p: true as const }] } };
    const f7 = planFacts(input({ diet }), 7);
    expect(f7.days).toHaveLength(1);
    expect(f7.days[0]).toMatchObject({ plannedKcal: 0, plannedProtein: 0, items: [{ name: 'Chicken bowl', planned: false }] });
    expect(f7.prep).toEqual([]);
    expect(f7.toBuy.names).toEqual(['chicken breast', 'rice']);
    expect(f7.nothingShown).toBeUndefined(); // 30 Dec is day 8
    expect(planFacts(input({ diet }), 8).days.map(d => d.day)).toEqual(['2026-12-23', '2026-12-30']);
  });
  it('caps toBuy at 40 names and counts the rest', () => {
    const big = food('b1', 'Big stew', { cat: 'protein', ing: Array.from({ length: 45 }, (_, k) => ing(`ingredient${k}x${'q'.repeat(k + 1)}`)) });
    const f = planFacts(input({ recipes: [big], diet: { plan: at(today, 'b1') } }), 1);
    expect(f.toBuy.names).toHaveLength(MAX_TO_BUY);
    expect(f.toBuy.more).toBe(5);
    expect(f.toBuy.count).toBe(45);
  });
  it('an unreadable Shopping list means every ingredient is to buy', () => {
    expect(planFacts(input({ diet: { plan: at(today, 'r1') } }), 1).toBuy.names).toEqual(['chicken breast', 'rice']);
  });
  it('sends no id, eaten food name or amount of an ingredient', () => {
    const text = JSON.stringify(planFacts(input({ diet: { plan }, entries: [entry('q', today)] }), 7));
    expect(text).not.toMatch(/secret|"id"|"q"/);
  });
});

describe('what the board shows besides stored items (review fixes)', () => {
  it('lists a daily snack (via snack, not planned) and a repeat (via repeat), and a snacks-only day is not "nothing planned"', () => {
    const f = planFacts(input({ diet: { snacks: [{ id: 'r3' }] } }), 2);
    expect(f.nothingShown).toBeUndefined();
    expect(f.days.map(d => d.day)).toEqual(['2026-12-23', '2026-12-24']);
    expect(f.days[0]!.items).toMatchObject([{ name: 'Greek yogurt', amount: '1 cup', planned: false, eaten: false, via: 'snack' }]);
  });
  it('a snack-only recipe with missing ingredients is named in toBuy and also listed, so the two never disagree', () => {
    const f = planFacts(input({ diet: { snacks: [{ id: 'r1' }] } }), 1);
    expect(f.days[0]!.items[0]).toMatchObject({ name: 'Chicken bowl', via: 'snack', planned: false });
    expect(f.toBuy.names).toEqual(['chicken breast', 'rice']);
  });
  it('lists a repeat as the board shows it (planned when the repeat is marked planned)', () => {
    const diet = { repeats: [{ rid: 'rp1', k: 'r' as const, id: 'r2', days: [0, 1, 2, 3, 4, 5, 6], from: '2026-12-01', p: true as const }] };
    const f = planFacts(input({ diet }), 1);
    expect(f.days[0]!.items).toMatchObject([{ name: 'Pasta', via: 'repeat', planned: true }]);
    expect(f.prep[0]).toMatchObject({ name: 'Pasta', portions: 1 });
    expect(f.days[0]).toMatchObject({ plannedKcal: 600 });
  });
  it('leaves a Keep handy food out of the days, prep and toBuy (the assistant\'s board rules say so)', () => {
    const diet = { repeats: [{ rid: 'rp1', k: 'r' as const, id: 'r2', days: [0, 1, 2, 3, 4, 5, 6], from: '2026-12-01', h: true as const }] };
    const f = planFacts(input({ diet }), 7);
    expect(f.days).toEqual([]);
    expect(f.prep).toEqual([]);
    expect(f.toBuy.names).toEqual([]);
  });
  it('never sends the name of an eaten item anywhere (item, prep, or toBuy), recipe or saved meal', () => {
    const diet = { plan: { [today]: [{ k: 'r' as const, id: 'r2', p: true as const, e: ['x1'] }, { k: 'm' as const, id: 'm1', p: true as const, e: ['x2'] }, { k: 'r' as const, id: 'r1', p: true as const }] }, meals: [{ id: 'm1', n: 'Secret saved lunch', items: [{ n: 'a', kcal: 100, p: 1 }] }] };
    const text = JSON.stringify(planFacts(input({ diet: diet as never, entries: [entry('x1', today), entry('x2', today)] }), 3));
    expect(text).not.toMatch(/Pasta|Secret saved lunch|spaghetti/);
    expect(text).toContain('(eaten)');
    expect(text).toContain('Chicken bowl'); // the uneaten one is still named
  });
  it('a saved meal is listed with its name, a removed recipe as removed, and a past day is left out', () => {
    const diet = { plan: { '2026-12-22': [{ k: 'r' as const, id: 'r1', p: true as const }], [today]: [{ k: 'm' as const, id: 'm1', p: true as const }, { k: 'r' as const, id: 'zz', p: true as const }] }, meals: [{ id: 'm1', n: 'Usual breakfast', items: [{ n: 'a', kcal: 400, p: 20 }] }] };
    const f = planFacts(input({ diet: diet as never }), 2);
    expect(f.days.map(d => d.day)).toEqual([today]);
    expect(f.days[0]!.items.map(i => i.name)).toEqual(['Usual breakfast', '(removed)']);
    expect(f.toBuy.names).toEqual([]);
  });
  it('passes on a note when Shopping was cut off or the window crosses into next month', () => {
    const cut = planFacts(input({ diet: { plan: at(today, 'r1') }, shoppingCapped: true }), 1);
    expect(cut.toBuy.notes?.[0]).toMatch(/cut off after 500/);
    const crossing = planFacts(input({ today: '2026-12-30', diet: { plan: at('2026-12-30', 'r1') } }), 4);
    expect(crossing.toBuy.notes).toBeUndefined(); // the window crosses into January but nothing is shown there
    const shownNext = planFacts(input({ today: '2026-12-30', diet: { plan: { ...at('2026-12-30', 'r1'), ...at('2027-01-01', 'r1') } } }), 4);
    expect(shownNext.toBuy.notes?.join(' ')).toMatch(/this month/);
    expect(planFacts(input({ diet: { plan: at(today, 'r1') } }), 3).toBuy.notes).toBeUndefined();
  });
});

describe('planDays', () => {
  it('holds the window to 1 to 14, default 7', () => {
    expect([planDays(undefined), planDays('3'), planDays(0), planDays(99), planDays(3.9), planDays(NaN)]).toEqual([7, 7, 1, 14, 3, 7]);
  });
});
