import { describe, expect, it } from 'vitest';
import type { BodyEntry, DietEntry, Recipe } from '../types.ts';
import { totalsFor } from '../lib/dietLog.js';
import { dayTotals } from '../lib/dietPlan.js';
import { recommend, targetsFor } from '../lib/dietTarget.js';
import { capDraftKcal, dayRefusal, foodsForRemaining, foodsWithBudget, nutritionDay, nutritionTargets, nutritionWeek, WHY_LIGHT, WHY_PROTEIN, WHY_USUAL, type NutritionInput } from './assistantNutrition.js';

// Today is Wednesday 2026-12-23, so this week is Sunday 20 to Saturday 26.
const today = '2026-12-23';
const food = (id: string, n: string, extra: Partial<Recipe> = {}): Recipe => ({ id, n, cat: 'ready', uses: ['meal'], ing: [], steps: [], kcal: 100, p: 5, ...extra });
const entry = (id: string, d: string, kcal: number, p: number, c?: number, f?: number): DietEntry => ({ id, d, n: `secret food ${id}`, kcal, p, ...(c !== undefined ? { c } : {}), ...(f !== undefined ? { f } : {}) });
const recipes = [food('r1', 'Rice bowl', { kcal: 500, p: 30 }), food('r2', 'Chicken dinner', { kcal: 600, p: 50, meal: 'dinner' }), food('r3', 'Greek yogurt', { kcal: 150, p: 20, unit: 'cup' }), food('r4', 'Apple', { kcal: 80, p: 0.5 }), food('r5', 'Huge pizza', { kcal: 1500, p: 60 }), food('r6', 'No numbers', { kcal: undefined, p: undefined }), food('r7', 'Flour', { uses: ['ingredient'] })];
const base = (over: Partial<NutritionInput> = {}): NutritionInput => ({ cfg: { diet: { kcal: 2000, protein: 150 } }, entries: [], recipes, body: [], today, ...over });

describe('nutritionDay', () => {
  // 3 entries today; r1 was planned and ticked eaten (it added e3), r2 is planned and not eaten.
  const entries = [entry('e1', today, 500, 40, 50, 10), entry('e2', today, 400, 30), entry('e3', today, 300, 20, 30, 5), entry('old', '2026-12-22', 1800, 120, 200, 60)];
  const diet = { kcal: 2000, protein: 150, plan: { [today]: [{ k: 'r' as const, id: 'r1', p: true as const, e: ['e3'] }, { k: 'r' as const, id: 'r2', p: true as const }, { k: 'r' as const, id: 'r3' }] } };
  const input = base({ entries, cfg: { diet } });

  it('gives the same eaten, planned-not-eaten, target and left figures as the board helpers (a ticked planned item counted once)', () => {
    const f = nutritionDay(input) as Exclude<ReturnType<typeof nutritionDay>, { error: string }>;
    const tot = totalsFor(entries, today);
    expect(f.eaten).toEqual({ kcal: tot.kcal, protein: tot.protein, carbs: tot.carbs, fat: tot.fat, entries: 3 });
    expect(f.eaten).toEqual({ kcal: 1200, protein: 90, carbs: 80, fat: 15, entries: 3 });
    const plannedByBoard = dayTotals([{ k: 'r', id: 'r2', p: true }], recipes, [], {});
    expect(f.planned).toEqual({ kcal: plannedByBoard.kcal, protein: plannedByBoard.protein, items: 1, itemsWithoutNumbers: 0 });
    expect(f.targets).toEqual({ kcal: 2000, protein: 150, carbs: targetsFor(diet, recommend(null, null)).carbs, fat: targetsFor(diet, recommend(null, null)).fat });
    expect(f.targetsFrom).toBe('typed');
    expect(f.left).toEqual({ kcal: 2000 - 1200 - 600, protein: 150 - 90 - 50 });
    expect(f.carbsFatMissing).toBe(true); // e2 has no carbs or fat
    expect(f.nothingLogged).toBeUndefined();
    expect(f.kind).toBe('today');
  });
  it('is signed when over the target, and sends no food name, id or micronutrient', () => {
    const f = nutritionDay(base({ entries: [entry('a', today, 2500, 100, 1, 1)] }));
    expect(f).toMatchObject({ left: { kcal: -500, protein: 50 } });
    expect(JSON.stringify(nutritionDay(input))).not.toMatch(/secret food|"id"|e1|micro/);
  });
  it('says nothing is logged for a day with no entries (not zero eaten) and a future day is not "nothing logged"', () => {
    expect(nutritionDay(base())).toMatchObject({ nothingLogged: true, eaten: { entries: 0, kcal: 0 }, left: { kcal: 2000, protein: 150 } });
    const future = nutritionDay(base(), '2026-12-25') as { nothingLogged?: true; kind: string };
    expect(future.kind).toBe('future');
    expect(future.nothingLogged).toBeUndefined();
  });
  it('returns null targets, targetsFrom none and no left when no target is typed and no goal is set', () => {
    const f = nutritionDay(base({ cfg: {} })) as { targets: object; targetsFrom: string; left?: unknown };
    expect(f.targets).toEqual({ kcal: null, protein: null, carbs: null, fat: null });
    expect(f.targetsFrom).toBe('none');
    expect(f.left).toBeUndefined();
  });
  it('says mixed when only some of the calorie and protein targets in force are typed', () => {
    const body: BodyEntry[] = [{ wk: '2026-12-21', d: '2026-12-22', w: 190 }];
    const goal = { bwGoal: { w: 180, start: { w: 200, d: '2026-12-01' } } };
    expect(nutritionTargets({ cfg: { ...goal, diet: { protein: 140 } }, body, today }).from).toBe('mixed'); // calories worked out
    expect(nutritionTargets({ cfg: { ...goal, diet: { kcal: 2100 } }, body, today }).from).toBe('mixed');
    expect(nutritionTargets({ cfg: { ...goal, diet: { kcal: 2100, protein: 140 } }, body, today }).from).toBe('typed');
    expect(nutritionTargets({ cfg: { diet: { protein: 140 } }, body: [], today }).from).toBe('typed'); // only one target exists and it is typed
    expect(nutritionTargets({ cfg: goal, body, today }).from).toBe('recommended');
  });
  it('uses the goal weight and the latest logged weight for the recommended target, exactly as the board does', () => {
    const body: BodyEntry[] = [{ wk: '2026-12-14', d: '2026-12-15', w: 200 }, { wk: '2026-12-21', d: '2026-12-22', w: 190 }];
    const cfg = { bwGoal: { w: 180, start: { w: 200, d: '2026-12-01' } } };
    const t = nutritionTargets({ cfg, body, today });
    const rec = recommend(180, 190, null, undefined);
    expect(rec.kind).toBe('ok');
    expect(t.from).toBe('recommended');
    expect(t.targets.kcal).toBe(rec.kind === 'ok' ? rec.kcal : -1);
    expect(t.targets.protein).toBe(rec.kind === 'ok' ? rec.protein : -1);
  });
  it('a past day has eaten and targets but no left and no planned; a removed planned food is without numbers, never zero calories', () => {
    const past = nutritionDay(input, '2026-12-22') as Record<string, unknown>;
    expect(past.kind).toBe('past');
    expect(past).not.toHaveProperty('left');
    expect(past).not.toHaveProperty('planned');
    expect(past.eaten).toMatchObject({ kcal: 1800, entries: 1 });
    const gone = nutritionDay(base({ cfg: { diet: { kcal: 2000, protein: 150, plan: { [today]: [{ k: 'r', id: 'deleted', p: true }, { k: 'r', id: 'r2', p: true }] } } } })) as { planned: object };
    expect(gone.planned).toEqual({ kcal: 600, protein: 50, items: 2, itemsWithoutNumbers: 1 });
  });
  it('refuses a day more than 400 days back, past the plan window, or not a date', () => {
    expect(nutritionDay(base(), '2025-01-01')).toHaveProperty('error');
    expect(nutritionDay(base(), '2028-01-01')).toHaveProperty('error');
    expect(nutritionDay(base(), 'tomorrow')).toHaveProperty('error');
    expect(nutritionDay(base(), '2026-02-30')).toHaveProperty('error');
    expect(dayRefusal('2025-11-18', today)).toBeNull(); // 400 days back is allowed
    expect(dayRefusal('2025-11-17', today)).not.toBeNull();
    expect(dayRefusal('2027-12-22', today)).toBeNull(); // the last plan day (364 ahead)
    expect(dayRefusal('2027-12-23', today)).not.toBeNull();
  });
});

describe('nutritionWeek', () => {
  // A 10-day fixture: Dec 14 to 23 logged on some days, 24 and 25 planned only.
  const entries = [
    entry('a', '2026-12-14', 2000, 150), entry('b', '2026-12-15', 1000, 60), // previous week
    entry('c', '2026-12-20', 2200, 160), entry('d', '2026-12-22', 1800, 100), entry('d2', '2026-12-22', 200, 20), entry('e', '2026-12-23', 1000, 150),
  ];
  const input = base({ entries, cfg: { diet: { kcal: 2000, protein: 150, plan: { '2026-12-24': [{ k: 'r', id: 'r2', p: true }], '2026-12-25': [{ k: 'r', id: 'r2', p: true }] } } } });
  it('returns Sunday to Saturday of the current week, today included, and averages over completed days with food only', () => {
    const w = nutritionWeek(input);
    expect(w.days.map(d => d.day)).toEqual(['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26']);
    expect(w.daysCounted).toBe(3); // Sun to Tue: today (Wed) is not complete
    expect(w.daysWithFood).toBe(2); // Sun and Tue (Mon has nothing)
    expect(w.days[1]).toMatchObject({ nothingLogged: true });
    expect(w.averageEaten).toEqual({ kcal: 2100, protein: 140 }); // today's 1,000 kcal is not in it
    expect(w.daysAtProtein).toBe(1); // Sunday's 160 reaches 150; Tuesday's 120 does not
    expect(w.todaySoFar).toEqual({ kcal: 1000, protein: 150 });
    expect(w.days[3]).toMatchObject({ kind: 'today', eaten: { kcal: 1000, protein: 150 } }); // still in days
  });
  it('has no todaySoFar when nothing is logged today, and no average when no completed day has food', () => {
    const none = nutritionWeek(base({ entries: [entry('t', today, 500, 30)] }));
    expect(none.averageEaten).toBeNull();
    expect(none.daysWithFood).toBe(0);
    expect(none.daysAtProtein).toBe(0);
    expect(none.todaySoFar).toEqual({ kcal: 500, protein: 30 });
    expect(nutritionWeek(base({ entries: [entry('s', '2026-12-20', 900, 50)] })).todaySoFar).toBeNull();
  });
  it('never lets a planned future day into an average, and shows its planned totals only', () => {
    const w = nutritionWeek(input);
    expect(w.days[4]).toMatchObject({ kind: 'future', eaten: { kcal: 0, protein: 0 }, planned: { kcal: 600, protein: 50 } });
    expect(w.days[4]).not.toHaveProperty('nothingLogged');
    expect(w.averageEaten!.kcal).toBe(2100);
  });
  it('reaches back by weeks (1 to 8), clamps the count, and a week with no food has a null average and a null protein count with no target', () => {
    expect(nutritionWeek(input, 2).days).toHaveLength(14);
    expect(nutritionWeek(input, 2).daysWithFood).toBe(4);
    expect(nutritionWeek(input, 99).days).toHaveLength(56);
    expect(nutritionWeek(input, 0).days).toHaveLength(7);
    const empty = nutritionWeek(base({ cfg: {} }));
    expect(empty.averageEaten).toBeNull();
    expect(empty.daysAtProtein).toBeNull();
    expect(empty.daysWithFood).toBe(0);
  });
});

describe('foodsForRemaining', () => {
  const ids = (r: ReturnType<typeof foodsForRemaining>) => ('foods' in r ? r.foods.map(f => f.id) : []);
  it('returns eatable saved foods with numbers that fit what is left, most protein first, each with a fixed reason and nothing numeric', () => {
    const r = foodsForRemaining(base({ entries: [entry('a', today, 1500, 100)] })); // left 500 kcal and 50 g protein
    expect(r).toEqual({ day: today, foods: [
      { id: 'r1', name: 'Rice bowl', unit: 'none (servings)', usualAmount: 1, why: WHY_PROTEIN },
      { id: 'r3', name: 'Greek yogurt', unit: 'cup', usualAmount: 1, why: WHY_LIGHT },
      { id: 'r4', name: 'Apple', unit: 'none (servings)', usualAmount: 1, why: WHY_LIGHT },
    ] }); // r2 (600), r5 (1500) pass the calories left; r6 has no numbers; r7 is an ingredient
    expect(JSON.stringify((r as { foods: object[] }).foods.map(f => Object.keys(f)))).toBe(JSON.stringify([['id', 'name', 'unit', 'usualAmount', 'why'], ['id', 'name', 'unit', 'usualAmount', 'why'], ['id', 'name', 'unit', 'usualAmount', 'why']]));
  });
  it('prefers foods whose usual meal is the asked slot, and takes the usual amount into account', () => {
    const r = foodsForRemaining(base(), today, 'dinner');
    expect(ids(r)[0]).toBe('r2');
    expect((r as { foods: { why: string }[] }).foods[0]!.why).toBe(WHY_USUAL);
    const big = foodsForRemaining(base({ recipes: [food('t', 'Trail mix', { kcal: 300, p: 8, usual: 8 })] }));
    expect(ids(big)).toEqual([]); // 8 portions is 2,400 kcal, over the 2,000 left
  });
  it('is capped at 8', () => {
    const many = Array.from({ length: 12 }, (_, k) => food(`m${k}`, `Food ${String(k).padStart(2, '0')}`));
    expect(ids(foodsForRemaining(base({ recipes: many })))).toHaveLength(8);
  });
  it('gives an empty list with a reason: no target, nothing left, no saved foods, a past day; and refuses a day out of range', () => {
    expect(foodsForRemaining(base({ cfg: {} }))).toEqual({ day: today, foods: [], reason: 'no target set' });
    expect(foodsForRemaining(base({ entries: [entry('a', today, 2100, 100)] }))).toEqual({ day: today, foods: [], reason: 'nothing left to fill' });
    expect(foodsForRemaining(base({ recipes: [recipes[5]!, recipes[6]!] }))).toEqual({ day: today, foods: [], reason: 'no saved foods with numbers' });
    expect(foodsForRemaining(base(), '2026-12-22')).toEqual({ day: '2026-12-22', foods: [], reason: 'that day is over' });
    expect(foodsForRemaining(base(), '2030-01-01')).toHaveProperty('error');
  });
  it('counts planned food not yet eaten against what is left', () => {
    const planned = base({ cfg: { diet: { kcal: 2000, protein: 150, plan: { [today]: [{ k: 'r', id: 'r5', p: true }] } } } }); // 1,500 planned: 500 left
    expect(ids(foodsForRemaining(planned))).toEqual(['r1', 'r3', 'r4']);
  });
});

describe('capDraftKcal', () => {
  const three = [food('x1', 'Big one', { kcal: 500, p: 30 }), food('x2', 'Big two', { kcal: 500, p: 30 }), food('x3', 'Big three', { kcal: 500, p: 30 })];
  const input = base({ recipes: three, entries: [entry('a', today, 1200, 80)] }); // 800 kcal left
  it('suggests three 500 kcal foods one by one but a draft of all three keeps only one', () => {
    const { result, budget } = foodsWithBudget(input);
    expect('foods' in result ? result.foods.map(f => f.id).sort() : []).toEqual(['x1', 'x2', 'x3']);
    expect(budget?.leftKcal).toBe(800);
    const lines = [{ id: 'x1', amount: 1 }, { id: 'x2', amount: 1 }, { id: 'x3', amount: 1 }];
    expect(capDraftKcal(lines, budget)).toEqual({ kept: [{ id: 'x1', amount: 1 }], leftOut: ['Big two', 'Big three'] });
  });
  it('counts the amount: half of each of two fits, and a later small food can still fit after a big one is dropped', () => {
    const { budget } = foodsWithBudget(input);
    expect(capDraftKcal([{ id: 'x1', amount: 0.5 }, { id: 'x2', amount: 0.5 }], budget).kept).toHaveLength(2); // 500 total
    expect(capDraftKcal([{ id: 'x1', amount: 1 }, { id: 'x2', amount: 1 }, { id: 'x3', amount: 0.5 }], budget).kept.map(l => l.id)).toEqual(['x1', 'x3']); // 500 + 250
  });
  it('never drops a food it does not know, and does nothing without a calorie budget', () => {
    const { budget } = foodsWithBudget(input);
    expect(capDraftKcal([{ id: 'x1', amount: 1 }, { id: 'other', amount: 9 }], budget).kept).toHaveLength(2);
    expect(capDraftKcal([{ id: 'x1', amount: 99 }], null).kept).toHaveLength(1);
    const protein = foodsWithBudget(base({ recipes: three, cfg: { diet: { protein: 150 } } })).budget; // protein target only: no calorie cap
    expect(protein?.leftKcal).toBeNull();
    expect(capDraftKcal([{ id: 'x1', amount: 9 }], protein).kept).toHaveLength(1);
  });
});
